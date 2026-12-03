package com.reviewertwo.reviewertwo_api.entity;

import com.reviewertwo.reviewertwo_api.enums.JobStatus;
import com.reviewertwo.reviewertwo_api.enums.RelatedStatus;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "review_jobs", indexes = @Index(name = "ix_jobs_user", columnList = "user_id,created_at"))
public class ReviewJobEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "version_id", nullable = false)
    private UUID versionId;

    @Column(name = "previous_job_id")
    private UUID previousJobId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private JobStatus status;

    @Column(name = "prompt_version", nullable = false, length = 20)
    private String promptVersion;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "finished_at")
    private Instant finishedAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "related_status", length = 20)
    private RelatedStatus relatedStatus;

    public RelatedStatus getRelatedStatus() {
        return relatedStatus == null ? RelatedStatus.PENDING : relatedStatus; // rows from before this feature
    }

    protected ReviewJobEntity() {}

    public static ReviewJobEntity create(UUID userId, UUID versionId, String promptVersion) {
        ReviewJobEntity j = new ReviewJobEntity();
        j.userId = userId;
        j.versionId = versionId;
        j.promptVersion = promptVersion;
        j.status = JobStatus.REVIEWING;
        j.createdAt = Instant.now();
        return j;
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public UUID getVersionId() { return versionId; }
    public UUID getPreviousJobId() { return previousJobId; }
    public JobStatus getStatus() { return status; }
    public String getPromptVersion() { return promptVersion; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getFinishedAt() { return finishedAt; }
}