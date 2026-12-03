package com.reviewertwo.reviewertwo_api.dto.response;

import java.time.Instant;

public record AuthResponse(String token, Instant expiresAt, UserProfileResponse user) {
}
