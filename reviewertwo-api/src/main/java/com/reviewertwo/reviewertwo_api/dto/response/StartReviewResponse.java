package com.reviewertwo.reviewertwo_api.dto.response;

import java.util.UUID;

public record StartReviewResponse(UUID jobId, String status) {}