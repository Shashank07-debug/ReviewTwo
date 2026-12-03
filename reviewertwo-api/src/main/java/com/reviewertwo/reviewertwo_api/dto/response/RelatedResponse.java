
// RelatedResponse.java
package com.reviewertwo.reviewertwo_api.dto.response;

import java.util.List;

public record RelatedResponse(String status, List<ClaimRelatedDto> claims) {}