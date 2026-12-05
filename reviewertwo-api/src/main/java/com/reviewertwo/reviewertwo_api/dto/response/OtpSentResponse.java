package com.reviewertwo.reviewertwo_api.dto.response;

public record OtpSentResponse(String message, int expiresInSeconds, int resendAfterSeconds) {}