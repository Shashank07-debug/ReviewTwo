package com.reviewertwo.reviewertwo_api.dto.response;

import java.util.UUID;

public record PaperUploadResponse(
        UUID paperId, UUID versionId, String status, int sections,
        String errorCode, String message) {}