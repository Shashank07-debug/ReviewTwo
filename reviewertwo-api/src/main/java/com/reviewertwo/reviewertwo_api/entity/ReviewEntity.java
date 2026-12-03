package com.reviewertwo.reviewertwo_api.entity;

import com.reviewertwo.reviewertwo_api.enums.ReviewStatus;
import com.reviewertwo.reviewertwo_api.enums.ReviewerType;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "reviews",
        indexes = @Index(name = "ix_reviews_job", columnList = "job_id"),
        uniqueConstraints = @UniqueConstraint(name = "uq_review_job_type", columnNames = {"job_id", "reviewer_type"}))
public class ReviewEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "job_id", nullable = false)
    private UUID jobId;

    @Enumerated(EnumType.STRING)
    @Column(name = "reviewer_type", nullable = false, length = 20)
    private ReviewerType reviewerType;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ReviewStatus status;

    private Integer score;

    @Column(name = "strengths_json", columnDefinition = "text")
    private String strengthsJson;

    @Column(name = "weaknesses_json", columnDefinition = "text")
    private String weaknessesJson;

    @Column(name = "questions_json", columnDefinition = "text")
    private String questionsJson;

    @Column(name = "confidence_note", columnDefinition = "text")
    private String confidenceNote;

    @Column(length = 1000)
    private String error;

    @Column(name = "started_at")
    private Instant startedAt;

    @Column(name = "finished_at")
    private Instant finishedAt;

    protected ReviewEntity() {}

    public static ReviewEntity pending(UUID jobId, ReviewerType type) {
        ReviewEntity r = new ReviewEntity();
        r.jobId = jobId;
        r.reviewerType = type;
        r.status = ReviewStatus.PENDING;
        return r;
    }

    public void complete(int score, String strengths, String weaknesses, String questions) {
        this.status = ReviewStatus.DONE;
        this.score = score;
        this.strengthsJson = strengths;
        this.weaknessesJson = weaknesses;
        this.questionsJson = questions;
        this.finishedAt = Instant.now();
    }

    public void fail(String message) {
        this.status = ReviewStatus.FAILED;
        this.error = message == null ? "Unknown error" : message.substring(0, Math.min(message.length(), 900));
        this.finishedAt = Instant.now();
    }
    public void setConfidenceNote(String note) { this.confidenceNote = note; }

    public UUID getId() { return id; }
    public UUID getJobId() { return jobId; }
    public ReviewerType getReviewerType() { return reviewerType; }
    public ReviewStatus getStatus() { return status; }
    public Integer getScore() { return score; }
    public String getStrengthsJson() { return strengthsJson; }
    public String getWeaknessesJson() { return weaknessesJson; }
    public String getQuestionsJson() { return questionsJson; }
    public String getConfidenceNote() { return confidenceNote; }
    public String getError() { return error; }
    public Instant getStartedAt() { return startedAt; }
    public Instant getFinishedAt() { return finishedAt; }
}