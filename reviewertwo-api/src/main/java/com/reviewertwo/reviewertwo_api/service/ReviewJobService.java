package com.reviewertwo.reviewertwo_api.service;

import com.reviewertwo.reviewertwo_api.dto.response.*;
import com.reviewertwo.reviewertwo_api.entity.*;
import com.reviewertwo.reviewertwo_api.enums.JobStatus;
import com.reviewertwo.reviewertwo_api.enums.ReviewStatus;
import com.reviewertwo.reviewertwo_api.enums.ReviewerType;
import com.reviewertwo.reviewertwo_api.enums.VersionStatus;
import com.reviewertwo.reviewertwo_api.repository.*;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;

@Service
public class ReviewJobService {

    private static final List<ReviewerType> ACTIVE_REVIEWERS =
            List.of(ReviewerType.METHODS, ReviewerType.NOVELTY, ReviewerType.WRITING);

    public record StartResult(UUID jobId, JobStatus status, List<UUID> reviewIds) {}

    private final PaperRepository papers;
    private final PaperVersionRepository versions;
    private final ReviewJobRepository jobs;
    private final ReviewRepository reviews;
    private final MetaReviewRepository metas;
    private final ClaimRepository claimRepo;
    private final RelatedPaperRepository relatedRepo;
    private final JsonMapper mapper;
    private final int dailyCap;

    public ReviewJobService(PaperRepository papers, PaperVersionRepository versions, ReviewJobRepository jobs,
                            ReviewRepository reviews, MetaReviewRepository metas, ClaimRepository claimRepo,
                            RelatedPaperRepository relatedRepo, JsonMapper mapper,
                            @Value("${app.review.daily-cap:10}") int dailyCap) {
        this.papers = papers;
        this.versions = versions;
        this.jobs = jobs;
        this.reviews = reviews;
        this.metas = metas;
        this.claimRepo = claimRepo;
        this.relatedRepo = relatedRepo;
        this.mapper = mapper;
        this.dailyCap = dailyCap;
    }

    @Transactional
    public StartResult start(UUID userId, UUID paperId) {
        papers.findByIdAndUserId(paperId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Paper not found"));
        PaperVersionEntity version = versions.findTopByPaperIdOrderByVersionNoDesc(paperId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "Paper has no version"));
        if (version.getStatus() != VersionStatus.READY) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Paper version is not ready (INVALID_STATE)");
        }
        if (jobs.countByUserIdAndCreatedAtAfter(userId, Instant.now().minus(Duration.ofDays(1))) >= dailyCap) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Daily review cap reached");
        }

        ReviewJobEntity job = jobs.save(ReviewJobEntity.create(userId, version.getId(), RubricPrompts.PROMPT_VERSION));
        List<UUID> reviewIds = new ArrayList<>();
        for (ReviewerType type : ACTIVE_REVIEWERS) {
            reviewIds.add(reviews.save(ReviewEntity.pending(job.getId(), type)).getId());
        }
        return new StartResult(job.getId(), job.getStatus(), reviewIds);
    }

    @Transactional(readOnly = true)
    public ReportResponse report(UUID userId, UUID jobId) {
        ReviewJobEntity job = jobs.findByIdAndUserId(jobId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Job not found"));
        int versionNo = versions.findById(job.getVersionId()).map(PaperVersionEntity::getVersionNo).orElse(0);

        List<ReviewerResult> results = new ArrayList<>();
        for (ReviewEntity r : reviews.findByJobIdOrderByReviewerType(jobId)) {
            boolean done = r.getStatus() == ReviewStatus.DONE;
            results.add(new ReviewerResult(
                    r.getReviewerType().name(), r.getStatus().name(),
                    done ? r.getScore() : null,
                    done ? Arrays.asList(mapper.readValue(r.getStrengthsJson(), String[].class)) : null,
                    done ? Arrays.asList(mapper.readValue(r.getWeaknessesJson(), WeaknessDto[].class)) : null,
                    done ? Arrays.asList(mapper.readValue(r.getQuestionsJson(), String[].class)) : null,
                    r.getConfidenceNote(), r.getError()));
        }

        List<ClaimDto> claimDtos = new ArrayList<>();
        List<ClaimEntity> claimRows = claimRepo.findByJobIdOrderByOrd(jobId);
        for (int i = 0; i < claimRows.size(); i++) {
            ClaimEntity c = claimRows.get(i);
            List<String> cited = c.getCitedJson() == null ? List.of()
                    : Arrays.asList(mapper.readValue(c.getCitedJson(), String[].class));
            claimDtos.add(new ClaimDto("c" + (i + 1), c.getText(), c.getSectionRef(),
                    c.getJudgement(), c.getJustification(), cited));
        }

        MetaDto meta = metas.findById(jobId).map(m -> new MetaDto(
                m.getVerdict(), m.getDisagreementNote(),
                Arrays.asList(mapper.readValue(m.getTopFixesJson(), TopFixDto[].class)),
                Arrays.asList(mapper.readValue(m.getMissingReviewersJson(), String[].class)))).orElse(null);

        RelatedSummaryDto related = new RelatedSummaryDto(
                job.getRelatedStatus().name(), (int) relatedRepo.countByJobId(jobId));

        return new ReportResponse(job.getId(), job.getStatus().name(), versionNo,
                ReportResponse.DISCLAIMER, results, claimDtos, meta, related);
    }

    @Transactional(readOnly = true)
    public RelatedResponse related(UUID userId, UUID jobId) {
        ReviewJobEntity job = jobs.findByIdAndUserId(jobId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Job not found"));
        Map<UUID, List<RelatedPaperDto>> byClaim = new HashMap<>();
        for (RelatedPaperEntity r : relatedRepo.findByJobIdOrderBySeq(jobId)) {
            byClaim.computeIfAbsent(r.getClaimId(), k -> new ArrayList<>()).add(new RelatedPaperDto(
                    "R" + r.getSeq(), r.getTitle(), r.getYear(), r.getVenue(), r.getUrl(),
                    r.getCitationCount(), r.getOverlap(), r.getOverlapNote()));
        }
        List<ClaimRelatedDto> out = new ArrayList<>();
        List<ClaimEntity> claimRows = claimRepo.findByJobIdOrderByOrd(jobId);
        for (int i = 0; i < claimRows.size(); i++) {
            ClaimEntity c = claimRows.get(i);
            out.add(new ClaimRelatedDto("c" + (i + 1), c.getText(), byClaim.getOrDefault(c.getId(), List.of())));
        }
        return new RelatedResponse(job.getRelatedStatus().name(), out);
    }
}