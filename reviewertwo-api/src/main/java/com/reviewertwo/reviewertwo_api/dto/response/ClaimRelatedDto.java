// ClaimRelatedDto.java
package com.reviewertwo.reviewertwo_api.dto.response;

import java.util.List;

public record ClaimRelatedDto(String claimId, String claim, List<RelatedPaperDto> papers) {}