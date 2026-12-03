package com.reviewertwo.reviewertwo_api.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.util.List;

public final class ReviewSchemas {
    private ReviewSchemas() {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record RawWeakness(String point, String severity, String sectionRef, String evidenceQuote) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record RawJudgement(String claim, String judgement, String justification, List<String> citedPapers) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ReviewerOutput(Integer score, List<String> strengths, List<RawWeakness> weaknesses,
                                 List<String> questions, List<RawJudgement> claims) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record RawFix(Integer rank, String fix, String impact, List<String> sources) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record MetaOutput(String verdict, String disagreementNote, List<RawFix> topFixes) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record RawClaim(String text, String sectionRef, String searchQuery) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ClaimsOutput(List<RawClaim> claims) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record RawOverlap(String candidate, String overlap, String note) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record OverlapOutput(List<RawOverlap> overlaps) {}
}