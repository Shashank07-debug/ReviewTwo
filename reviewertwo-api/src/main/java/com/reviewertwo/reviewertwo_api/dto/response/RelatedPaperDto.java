// RelatedPaperDto.java
package com.reviewertwo.reviewertwo_api.dto.response;

public record RelatedPaperDto(String id, String title, Integer year, String venue, String url,
                              Integer citationCount, String overlap, String overlapNote) {}