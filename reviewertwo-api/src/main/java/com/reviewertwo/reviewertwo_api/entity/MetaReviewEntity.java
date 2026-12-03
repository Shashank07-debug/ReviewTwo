package com.reviewertwo.reviewertwo_api.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "meta_reviews")
public class MetaReviewEntity {

    @Id
    @Column(name = "job_id")
    private UUID jobId;

    @Column(nullable = false, length = 20)
    private String verdict;

    @Column(name = "disagreement_note", columnDefinition = "text")
    private String disagreementNote;

    @Column(name = "top_fixes_json", nullable = false, columnDefinition = "text")
    private String topFixesJson;

    @Column(name = "missing_reviewers_json", columnDefinition = "text")
    private String missingReviewersJson;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected MetaReviewEntity() {}

    public static MetaReviewEntity of(UUID jobId, String verdict, String note,
                                      String topFixesJson, String missingJson) {
        MetaReviewEntity m = new MetaReviewEntity();
        m.jobId = jobId;
        m.verdict = verdict;
        m.disagreementNote = note;
        m.topFixesJson = topFixesJson;
        m.missingReviewersJson = missingJson;
        m.createdAt = Instant.now();
        return m;
    }

    public UUID getJobId() { return jobId; }
    public String getVerdict() { return verdict; }
    public String getDisagreementNote() { return disagreementNote; }
    public String getTopFixesJson() { return topFixesJson; }
    public String getMissingReviewersJson() { return missingReviewersJson; }
}