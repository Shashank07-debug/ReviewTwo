// ReportResponse.java (replace)
package com.reviewertwo.reviewertwo_api.dto.response;

import java.util.List;
import java.util.UUID;

public record ReportResponse(UUID jobId, String status, int version, String disclaimer,
                             List<ReviewerResult> reviewers, List<ClaimDto> claims,
                             MetaDto meta, RelatedSummaryDto related) {
    public static final String DISCLAIMER = "Simulated review. Not a substitute for human peer review.";
}