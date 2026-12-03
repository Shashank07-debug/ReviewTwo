package com.reviewertwo.reviewertwo_api.service;

import com.reviewertwo.reviewertwo_api.dto.response.WeaknessDto;
import com.reviewertwo.reviewertwo_api.entity.*;
import com.reviewertwo.reviewertwo_api.enums.JobStatus;
import com.reviewertwo.reviewertwo_api.enums.RelatedStatus;
import com.reviewertwo.reviewertwo_api.enums.ReviewStatus;
import com.reviewertwo.reviewertwo_api.enums.ReviewerType;
import com.reviewertwo.reviewertwo_api.repository.*;
import java.time.Instant;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

@Service
public class ReviewerService {

    private static final Logger log = LoggerFactory.getLogger(ReviewerService.class);
    private static final Set<String> JUDGEMENTS = Set.of("NEW", "INCREMENTAL", "COVERED");
    private static final String LOW_CONFIDENCE =
            "Related-work check unavailable; novelty verdict has lower confidence";

    private final ReviewRepository reviews;
    private final ReviewJobRepository jobs;
    private final PaperVersionRepository versions;
    private final PaperRepository papers;
    private final PaperSectionRepository sections;
    private final ClaimRepository claimRepo;
    private final RelatedPaperRepository relatedRepo;
    private final LlmGateway llm;
    private final WeaknessValidator validator;
    private final MetaReviewService metaService;
    private final ProgressPublisher progress;
    private final JsonMapper mapper;
    private final long noveltyWaitSeconds;

    public ReviewerService(ReviewRepository reviews, ReviewJobRepository jobs, PaperVersionRepository versions,
                           PaperRepository papers, PaperSectionRepository sections, ClaimRepository claimRepo,
                           RelatedPaperRepository relatedRepo, LlmGateway llm, WeaknessValidator validator,
                           MetaReviewService metaService, ProgressPublisher progress, JsonMapper mapper,
                           @Value("${app.review.novelty-wait-seconds:45}") long noveltyWaitSeconds) {
        this.reviews = reviews;
        this.jobs = jobs;
        this.versions = versions;
        this.papers = papers;
        this.sections = sections;
        this.claimRepo = claimRepo;
        this.relatedRepo = relatedRepo;
        this.llm = llm;
        this.validator = validator;
        this.metaService = metaService;
        this.progress = progress;
        this.mapper = mapper;
        this.noveltyWaitSeconds = noveltyWaitSeconds;
    }

    /** No DB transaction is held during the LLM call. */
    public void run(UUID reviewId) {
        if (reviews.claim(reviewId, ReviewStatus.PENDING, ReviewStatus.RUNNING, Instant.now()) == 0) {
            return; // someone else owns it, or it already finished
        }
        ReviewEntity review = reviews.findById(reviewId).orElseThrow();
        UUID jobId = review.getJobId();
        ReviewerType type = review.getReviewerType();
        String reviewer = type.name();
        progress.reviewerStarted(jobId, reviewer);
        try {
            ReviewJobEntity job = jobs.findById(jobId).orElseThrow();
            PaperVersionEntity version = versions.findById(job.getVersionId()).orElseThrow();
            PaperEntity paper = papers.findById(version.getPaperId()).orElseThrow();

            List<PaperSectionEntity> all = sections.findByVersionIdOrderByOrd(version.getId());
            RubricPrompts.PromptInput input =
                    RubricPrompts.buildUser(paper.getTitle(), RubricPrompts.select(type, all));

            List<ClaimEntity> claimRows = List.of();
            List<RelatedPaperEntity> relatedRows = List.of();
            RelatedStatus relatedStatus = null;
            if (type == ReviewerType.NOVELTY) {
                relatedStatus = awaitRelated(jobId);
                claimRows = claimRepo.findByJobIdOrderByOrd(jobId);
                relatedRows = relatedStatus == RelatedStatus.DONE
                        ? relatedRepo.findByJobIdOrderBySeq(jobId) : List.of();
                input = withNoveltyContext(input, claimRows, relatedRows, relatedStatus);
            }
            String system = RubricPrompts.systemPrompt(type);

            ReviewSchemas.ReviewerOutput out = callWithRetry(system, input.text());
            List<WeaknessDto> weaknesses = validator.validate(type, out.weaknesses(), input);
            List<String> strengths = out.strengths() == null ? List.of()
                    : out.strengths().stream().limit(4).toList();

            ReviewStatus current = reviews.findById(reviewId).map(ReviewEntity::getStatus).orElse(null);
            if (current != ReviewStatus.RUNNING) {
                log.info("{} review {} finished late (status {}), result discarded", type, reviewId, current);
                return; // the finally block still runs finishJobIfDone
            }

            if (type == ReviewerType.NOVELTY) {
                applyJudgements(claimRows, relatedRows, out.claims());
                if (relatedStatus != RelatedStatus.DONE) review.setConfidenceNote(LOW_CONFIDENCE);
            }
            review.complete(out.score(),
                    mapper.writeValueAsString(strengths),
                    mapper.writeValueAsString(weaknesses),
                    mapper.writeValueAsString(out.questions().stream().limit(3).toList()));
            reviews.save(review);
            progress.reviewerDone(jobId, reviewer, out.score(), "DONE");
            log.info("{} review done: score={}, weaknesses={}", type, out.score(), weaknesses.size());
        } catch (Exception e) {
            log.warn("{} review failed", type, e);
            if (reviews.findById(reviewId).map(ReviewEntity::getStatus).orElse(null) == ReviewStatus.RUNNING) {
                review.fail(e.getClass().getSimpleName() + ": " + e.getMessage());
                reviews.save(review);
                progress.reviewerDone(jobId, reviewer, null, "FAILED");
            }
        } finally {
            finishJobIfDone(jobId);
        }
    }

    // ---- novelty support ----

    /** Polls related_status every second; returns whatever it is when the wait ends. */
    private RelatedStatus awaitRelated(UUID jobId) {
        long deadline = System.nanoTime() + noveltyWaitSeconds * 1_000_000_000L;
        while (true) {
            RelatedStatus s = jobs.relatedStatusOf(jobId);
            if (s == RelatedStatus.DONE || s == RelatedStatus.SKIPPED) return s;
            if (System.nanoTime() >= deadline) return s == null ? RelatedStatus.PENDING : s;
            try {
                Thread.sleep(1000);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return s == null ? RelatedStatus.PENDING : s;
            }
        }
    }

    private RubricPrompts.PromptInput withNoveltyContext(RubricPrompts.PromptInput base, List<ClaimEntity> claims,
                                                         List<RelatedPaperEntity> related, RelatedStatus status) {
        StringBuilder sb = new StringBuilder(base.text()).append("[CLAIMS]\n");
        Map<UUID, String> tagByClaimId = new HashMap<>();
        if (claims.isEmpty()) {
            sb.append("(none extracted: return an empty claims list)\n");
        }
        for (int i = 0; i < claims.size(); i++) {
            ClaimEntity c = claims.get(i);
            String tag = "C" + (i + 1);
            tagByClaimId.put(c.getId(), tag);
            sb.append(tag).append(": ").append(c.getText()).append(" (made in section ref \"")
                    .append(c.getSectionRef() == null ? "unknown" : c.getSectionRef()).append("\")\n");
        }
        sb.append("\n[RELATED PAPERS]\n");
        if (related.isEmpty()) {
            sb.append(status == RelatedStatus.DONE
                    ? "None of the retrieved papers overlaps. Judge every claim NEW.\n"
                    : "No external evidence is available (related-work check did not complete). "
                    + "Do not claim that any paper overlaps; judge from the draft only.\n");
        }
        for (RelatedPaperEntity r : related) {
            sb.append('R').append(r.getSeq()).append(" (for ").append(tagByClaimId.getOrDefault(r.getClaimId(), "?"))
                    .append("): ").append(r.getTitle());
            if (r.getYear() != null) sb.append(" (").append(r.getYear()).append(')');
            sb.append(", overlap ").append(r.getOverlap()).append(": ").append(r.getOverlapNote()).append('\n');
        }
        return new RubricPrompts.PromptInput(sb.toString(), base.allowedRefs(), base.headingToRef(),
                base.normTextByRef());
    }

    /** Server-side validation of claim judgements: unknown tags dropped; overlap without a cited paper becomes NEW. */
    private void applyJudgements(List<ClaimEntity> claims, List<RelatedPaperEntity> related,
                                 List<ReviewSchemas.RawJudgement> raw) {
        if (raw == null || claims.isEmpty()) return;
        Map<String, ClaimEntity> claimByTag = new HashMap<>();
        for (int i = 0; i < claims.size(); i++) claimByTag.put("C" + (i + 1), claims.get(i));
        Set<String> paperTags = new HashSet<>();
        for (RelatedPaperEntity r : related) paperTags.add("R" + r.getSeq());

        for (ReviewSchemas.RawJudgement j : raw) {
            if (j == null || j.claim() == null) continue;
            ClaimEntity claim = claimByTag.get(j.claim().strip().toUpperCase(Locale.ROOT));
            if (claim == null) continue;
            String judgement = j.judgement() == null ? "" : j.judgement().strip().toUpperCase(Locale.ROOT);
            if (!JUDGEMENTS.contains(judgement)) continue;

            List<String> cited = new ArrayList<>();
            if (j.citedPapers() != null) {
                for (String t : j.citedPapers()) {
                    if (t == null) continue;
                    String tag = t.strip().toUpperCase(Locale.ROOT);
                    if (paperTags.contains(tag) && !cited.contains(tag)) cited.add(tag);
                }
            }
            String justification = j.justification() == null ? "" : j.justification().strip();
            if (!judgement.equals("NEW") && cited.isEmpty()) {
                judgement = "NEW";
                justification = "No overlap found among the retrieved papers.";
            } else if (justification.isEmpty()) {
                justification = cited.isEmpty() ? "No overlap found." : "See cited papers.";
            }
            if (justification.length() > 600) justification = justification.substring(0, 600);
            claim.judge(judgement, justification, mapper.writeValueAsString(cited));
            claimRepo.save(claim);
        }
    }

    // ---- shared ----

    private ReviewSchemas.ReviewerOutput callWithRetry(String system, String user) {
        String raw = llm.complete(system, user);
        try {
            return parse(raw);
        } catch (RuntimeException first) {
            log.warn("Invalid reviewer output, retrying once: {}", first.getMessage());
            String retryUser = user + "\n\nYour previous reply was invalid (" + first.getMessage()
                    + "). Return ONLY valid JSON that matches the schema exactly.";
            return parse(llm.complete(system, retryUser));
        }
    }

    private ReviewSchemas.ReviewerOutput parse(String raw) {
        ReviewSchemas.ReviewerOutput out =
                mapper.readValue(JsonText.object(raw), ReviewSchemas.ReviewerOutput.class);
        if (out.score() == null || out.score() < 1 || out.score() > 10) {
            throw new IllegalArgumentException("score must be an integer from 1 to 10");
        }
        if (out.questions() == null || out.questions().size() < 3) {
            throw new IllegalArgumentException("exactly 3 questions are required");
        }
        return out;
    }

    public void finishJobIfDone(UUID jobId) {
        boolean open = reviews.existsByJobIdAndStatusIn(jobId, List.of(ReviewStatus.PENDING, ReviewStatus.RUNNING));
        if (!open && jobs.advance(jobId, JobStatus.REVIEWING, JobStatus.META) == 1) {
            metaService.run(jobId); // only the winner of the guarded update gets here
        }
    }
}