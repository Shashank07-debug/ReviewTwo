package com.reviewertwo.reviewertwo_api.dto.response;

import com.reviewertwo.reviewertwo_api.enums.AuthProvider;
import java.util.UUID;

public record UserProfileResponse(UUID id, String name, String email, AuthProvider provider) {
}
