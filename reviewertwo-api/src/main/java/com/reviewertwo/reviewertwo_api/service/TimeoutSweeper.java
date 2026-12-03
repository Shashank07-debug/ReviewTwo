package com.reviewertwo.reviewertwo_api.service;

import com.reviewertwo.reviewertwo_api.entity.ReviewEntity;
import com.reviewertwo.reviewertwo_api.enums.ReviewStatus;
import com.reviewertwo.reviewertwo_api.repository.ReviewRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class TimeoutSweeper {

    private static final Logger log = LoggerFactory.getLogger(TimeoutSweeper.class);

    private final ReviewRepository reviews;
    private final ReviewerService reviewerService;
    private final ProgressPublisher progress;
    private final long timeoutSeconds;

    public TimeoutSweeper(ReviewRepository reviews, ReviewerService reviewerService, ProgressPublisher progress,
                          @Value("${app.review.reviewer-timeout-seconds:150}") long timeoutSeconds) {
        this.reviews = reviews;
        this.reviewerService = reviewerService;
        this.progress = progress;
        this.timeoutSeconds = timeoutSeconds;
    }

    @Scheduled(fixedDelay = 5000, initialDelay = 15000)
    public void sweep() {
        try {
            Instant now = Instant.now();
            Instant cutoff = now.minus(Duration.ofSeconds(timeoutSeconds));
            List<ReviewEntity> stale = new ArrayList<>();
            stale.addAll(reviews.findByStatusAndStartedAtBefore(ReviewStatus.RUNNING, cutoff));
            // PENDING reviews never started (consumer down): measured from job creation
            stale.addAll(reviews.findPendingForJobsCreatedBefore(ReviewStatus.PENDING, cutoff));

            for (ReviewEntity r : stale) {
                ReviewStatus from = r.getStatus();
                String msg = "Reviewer exceeded " + timeoutSeconds + " s";
                if (reviews.expire(r.getId(), from, ReviewStatus.TIMEOUT, msg, now) == 1) {
                    log.warn("{} review {} timed out", r.getReviewerType(), r.getId());
                    progress.reviewerDone(r.getJobId(), r.getReviewerType().name(), null, "TIMEOUT");
                    reviewerService.finishJobIfDone(r.getJobId());
                }
            }
        } catch (RuntimeException e) {
            log.warn("Timeout sweep failed", e);
        }
    }
}