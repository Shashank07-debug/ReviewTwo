package com.reviewertwo.reviewertwo_api.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.util.List;

public final class ReviewSchemas {
    private ReviewSchemas() {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record RawWeakness(String point, String severity, String sectionRef, String evidenceQuote) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ReviewerOutput(Integer score, List<String> strengths,
                                 List<RawWeakness> weaknesses, List<String> questions) {}
}