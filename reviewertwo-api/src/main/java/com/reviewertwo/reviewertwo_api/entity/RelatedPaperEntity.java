package com.reviewertwo.reviewertwo_api.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "related_papers", indexes = @Index(name = "ix_related_job", columnList = "job_id"))
public class RelatedPaperEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "job_id", nullable = false)
    private UUID jobId;

    @Column(name = "claim_id", nullable = false)
    private UUID claimId;

    /** Order within the job; the tag shown to the model is "R" + seq. */
    @Column(name = "seq", nullable = false)
    private int seq;

    @Column(name = "external_id", nullable = false)
    private String externalId;

    @Column(nullable = false, columnDefinition = "text")
    private String title;

    @Column(nullable = false, columnDefinition = "text")
    private String url;

    @Column(name = "pub_year")
    private Integer year;

    @Column(columnDefinition = "text")
    private String venue;

    @Column(name = "citation_count")
    private Integer citationCount;

    @Column(length = 10)
    private String overlap;

    @Column(name = "overlap_note", columnDefinition = "text")
    private String overlapNote;

    protected RelatedPaperEntity() {}

    public static RelatedPaperEntity of(UUID jobId, UUID claimId, int seq, String externalId, String title,
                                        String url, Integer year, String venue, Integer citationCount,
                                        String overlap, String overlapNote) {
        RelatedPaperEntity r = new RelatedPaperEntity();
        r.jobId = jobId;
        r.claimId = claimId;
        r.seq = seq;
        r.externalId = externalId;
        r.title = title;
        r.url = url;
        r.year = year;
        r.venue = venue;
        r.citationCount = citationCount;
        r.overlap = overlap;
        r.overlapNote = overlapNote;
        return r;
    }

    public UUID getId() { return id; }
    public UUID getJobId() { return jobId; }
    public UUID getClaimId() { return claimId; }
    public int getSeq() { return seq; }
    public String getExternalId() { return externalId; }
    public String getTitle() { return title; }
    public String getUrl() { return url; }
    public Integer getYear() { return year; }
    public String getVenue() { return venue; }
    public Integer getCitationCount() { return citationCount; }
    public String getOverlap() { return overlap; }
    public String getOverlapNote() { return overlapNote; }
}