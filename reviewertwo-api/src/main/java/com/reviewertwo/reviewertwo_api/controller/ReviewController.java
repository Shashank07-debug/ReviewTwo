package com.reviewertwo.reviewertwo_api.controller;

import com.reviewertwo.reviewertwo_api.dto.response.RelatedResponse;
import com.reviewertwo.reviewertwo_api.dto.response.ReportResponse;
import com.reviewertwo.reviewertwo_api.dto.response.StartReviewResponse;
import com.reviewertwo.reviewertwo_api.service.ReviewJobService;
import com.reviewertwo.reviewertwo_api.service.ReviewRunner;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class ReviewController {

    private final ReviewJobService jobService;
    private final ReviewRunner runner;

    public ReviewController(ReviewJobService jobService, ReviewRunner runner) {
        this.jobService = jobService;
        this.runner = runner;
    }

    @PostMapping("/papers/{paperId}/reviews")
    public ResponseEntity<StartReviewResponse> start(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID paperId) {
        ReviewJobService.StartResult r = jobService.start(UUID.fromString(jwt.getSubject()), paperId);
        runner.runRelatedAsync(r.jobId());   // after the transaction has committed
        runner.runAsync(r.reviewIds());
        return ResponseEntity.status(HttpStatus.ACCEPTED)
                .body(new StartReviewResponse(r.jobId(), r.status().name()));
    }

    @GetMapping("/reviews/{jobId}")
    public ReportResponse report(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID jobId) {
        return jobService.report(UUID.fromString(jwt.getSubject()), jobId);
    }

    @GetMapping("/reviews/{jobId}/related")
    public RelatedResponse related(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID jobId) {
        return jobService.related(UUID.fromString(jwt.getSubject()), jobId);
    }
}