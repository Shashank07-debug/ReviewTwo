package com.reviewertwo.reviewertwo_api.dto.response;

import java.time.Instant;
import java.util.UUID;

public record PaperSummaryResponse(
        UUID paperId, String title, Integer latestVersion, UUID latestVersionId,
        String status, Instant createdAt) {}