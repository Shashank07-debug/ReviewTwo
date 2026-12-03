package com.reviewertwo.reviewertwo_api.dto.response;

import java.util.List;

public record MetaDto(String verdict, String disagreementNote,
                      List<TopFixDto> topFixes, List<String> missingReviewers) {}