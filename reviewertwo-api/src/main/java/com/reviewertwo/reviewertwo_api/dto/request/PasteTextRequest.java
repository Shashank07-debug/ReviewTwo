package com.reviewertwo.reviewertwo_api.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PasteTextRequest(
        @NotBlank @Size(max = 250_000) String text) {}