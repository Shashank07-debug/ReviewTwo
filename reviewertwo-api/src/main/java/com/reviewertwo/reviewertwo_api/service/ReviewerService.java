package com.reviewertwo.reviewertwo_api.service;

import com.reviewertwo.reviewertwo_api.dto.response.WeaknessDto;
import com.reviewertwo.reviewertwo_api.entity.*;
import com.reviewertwo.reviewertwo_api.enums.JobStatus;
import com.reviewertwo.reviewertwo_api.enums.ReviewStatus;
import com.reviewertwo.reviewertwo_api.repository.*;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

@Service
public class ReviewerService {

    private static final Logger log = LoggerFactory.getLogger(ReviewerService.class);

    private final ReviewRepository reviews;
    private final ReviewJobRepository jobs;
    private final PaperVersionRepository versions;
    private final PaperRepository papers;
    private final PaperSectionRepository sections;
    private final LlmGateway llm;
    private final WeaknessValidator validator;
    private final JsonMapper mapper;

    public ReviewerService(ReviewRepository reviews, ReviewJobRepository jobs, PaperVersionRepository versions,
                           PaperRepository papers, PaperSectionRepository sections, LlmGateway llm,
                           WeaknessValidator validator, JsonMapper mapper) {
        this.reviews = reviews;
        this.jobs = jobs;
        this.versions = versions;
        this.papers = papers;
        this.sections = sections;
        this.llm = llm;
        this.validator = validator;
        this.mapper = mapper;
    }

    /** No DB transaction is held during the LLM call. */
    public void run(UUID reviewId) {
        if (reviews.claim(reviewId, ReviewStatus.PENDING, ReviewStatus.RUNNING, Instant.now()) == 0) {
            return; // someone else owns it, or it already finished
        }
        ReviewEntity review = reviews.findById(reviewId).orElseThrow();
        try {
            ReviewJobEntity job = jobs.findById(review.getJobId()).orElseThrow();
            PaperVersionEntity version = versions.findById(job.getVersionId()).orElseThrow();
            PaperEntity paper = papers.findById(version.getPaperId()).orElseThrow();

            List<PaperSectionEntity> all = sections.findByVersionIdOrderByOrd(version.getId());
            List<PaperSectionEntity> chosen = RubricPrompts.select(review.getReviewerType(), all);
            RubricPrompts.PromptInput input = RubricPrompts.buildUser(paper.getTitle(), chosen);
            String system = RubricPrompts.systemPrompt(review.getReviewerType());

            ReviewSchemas.ReviewerOutput out = callWithRetry(system, input.text());
            List<WeaknessDto> weaknesses =
                    validator.validate(review.getReviewerType(), out.weaknesses(), input);
            List<String> strengths = out.strengths() == null ? List.of()
                    : out.strengths().stream().limit(4).toList();

            review.complete(out.score(),
                    mapper.writeValueAsString(strengths),
                    mapper.writeValueAsString(weaknesses),
                    mapper.writeValueAsString(out.questions().stream().limit(3).toList()));
            reviews.save(review);
            log.info("{} review done: score={}, weaknesses={}", review.getReviewerType(),
                    out.score(), weaknesses.size());
        } catch (Exception e) {
            log.warn("{} review failed", review.getReviewerType(), e);
            review.fail(e.getClass().getSimpleName() + ": " + e.getMessage());
            reviews.save(review);
        } finally {
            finishJobIfDone(review.getJobId());
        }
    }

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
        if (raw == null) throw new IllegalArgumentException("empty response");
        int start = raw.indexOf('{');
        int end = raw.lastIndexOf('}');
        if (start < 0 || end <= start) throw new IllegalArgumentException("no JSON object found");
        ReviewSchemas.ReviewerOutput out =
                mapper.readValue(raw.substring(start, end + 1), ReviewSchemas.ReviewerOutput.class);
        if (out.score() == null || out.score() < 1 || out.score() > 10) {
            throw new IllegalArgumentException("score must be an integer from 1 to 10");
        }
        if (out.questions() == null || out.questions().size() < 3) {
            throw new IllegalArgumentException("exactly 3 questions are required");
        }
        return out;
    }

    private void finishJobIfDone(UUID jobId) {
        boolean open = reviews.existsByJobIdAndStatusIn(jobId, List.of(ReviewStatus.PENDING, ReviewStatus.RUNNING));
        if (!open) {
            jobs.transition(jobId, JobStatus.REVIEWING, JobStatus.COMPLETED, Instant.now());
        }
    }
}