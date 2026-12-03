package com.reviewertwo.reviewertwo_api.controller;

import com.reviewertwo.reviewertwo_api.entity.ReviewJobEntity;
import com.reviewertwo.reviewertwo_api.enums.JobStatus;
import com.reviewertwo.reviewertwo_api.repository.ReviewJobRepository;
import com.reviewertwo.reviewertwo_api.service.ProgressPublisher;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api/v1")
public class SseController {

    private final ReviewJobRepository jobs;
    private final ProgressPublisher progress;

    public SseController(ReviewJobRepository jobs, ProgressPublisher progress) {
        this.jobs = jobs;
        this.progress = progress;
    }

    @GetMapping(value = "/reviews/{jobId}/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID jobId,
                             @RequestHeader(value = "Last-Event-ID", required = false) String lastId) {
        UUID userId = UUID.fromString(jwt.getSubject());
        ReviewJobEntity job = jobs.findByIdAndUserId(jobId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Job not found"));

        long last = 0;
        if (lastId != null) {
            try { last = Long.parseLong(lastId.trim()); } catch (NumberFormatException ignored) { }
        }
        SseEmitter emitter = progress.subscribe(jobId, last);

        // job finished before this client connected (or the buffer expired): tell it to refetch the report
        boolean finished = job.getStatus() == JobStatus.COMPLETED || job.getStatus() == JobStatus.FAILED;
        if (finished && !progress.hasTerminal(jobId)) {
            progress.metaDone(jobId, null);
        }
        return emitter;
    }
}