package com.reviewertwo.reviewertwo_api.dto.response;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ReviewerResult(String reviewer, String status, Integer score,
                             List<String> strengths, List<WeaknessDto> weaknesses,
                             List<String> questions, String confidenceNote, String error) {}