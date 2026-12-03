package com.reviewertwo.reviewertwo_api.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "claims", indexes = @Index(name = "ix_claims_job", columnList = "job_id"))
public class ClaimEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "job_id", nullable = false)
    private UUID jobId;

    @Column(name = "ord", nullable = false)
    private int ord;

    @Column(nullable = false, columnDefinition = "text")
    private String text;

    @Column(name = "section_ref")
    private String sectionRef;

    @Column(name = "search_query", nullable = false, length = 300)
    private String searchQuery;

    @Column(length = 20)
    private String judgement;

    @Column(columnDefinition = "text")
    private String justification;

    @Column(name = "cited_json", columnDefinition = "text")
    private String citedJson;

    protected ClaimEntity() {}

    public static ClaimEntity create(UUID jobId, int ord, String text, String sectionRef, String searchQuery) {
        ClaimEntity c = new ClaimEntity();
        c.jobId = jobId;
        c.ord = ord;
        c.text = text;
        c.sectionRef = sectionRef;
        c.searchQuery = searchQuery;
        return c;
    }

    public void judge(String judgement, String justification, String citedJson) {
        this.judgement = judgement;
        this.justification = justification;
        this.citedJson = citedJson;
    }

    public UUID getId() { return id; }
    public UUID getJobId() { return jobId; }
    public int getOrd() { return ord; }
    public String getText() { return text; }
    public String getSectionRef() { return sectionRef; }
    public String getSearchQuery() { return searchQuery; }
    public String getJudgement() { return judgement; }
    public String getJustification() { return justification; }
    public String getCitedJson() { return citedJson; }
}