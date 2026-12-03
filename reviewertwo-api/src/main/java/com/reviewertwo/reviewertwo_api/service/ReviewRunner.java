package com.reviewertwo.reviewertwo_api.service;

import jakarta.annotation.PreDestroy;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

// In-process stand-in for the Kafka consumers. Replaced by paper.ready consumers later.
@Component
public class ReviewRunner {

    private static final Logger log = LoggerFactory.getLogger(ReviewRunner.class);

    private final ExecutorService pool = Executors.newVirtualThreadPerTaskExecutor();
    private final ReviewerService reviewerService;
    private final RelatedWorkService relatedWorkService;

    public ReviewRunner(ReviewerService reviewerService, RelatedWorkService relatedWorkService) {
        this.reviewerService = reviewerService;
        this.relatedWorkService = relatedWorkService;
    }

    public void runRelatedAsync(UUID jobId) {
        pool.submit(() -> {
            try {
                relatedWorkService.run(jobId);
            } catch (Exception e) {
                log.error("Related-work task crashed for {}", jobId, e);
            }
        });
    }

    public void runAsync(List<UUID> reviewIds) {
        for (UUID id : reviewIds) {
            pool.submit(() -> {
                try {
                    reviewerService.run(id);
                } catch (Exception e) {
                    log.error("Reviewer task crashed for {}", id, e);
                }
            });
        }
    }

    @PreDestroy
    void shutdown() {
        pool.shutdown();
    }
}