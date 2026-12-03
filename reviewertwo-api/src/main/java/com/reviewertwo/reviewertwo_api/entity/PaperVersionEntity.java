package com.reviewertwo.reviewertwo_api.entity;

import com.reviewertwo.reviewertwo_api.enums.VersionStatus;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "paper_versions",
        uniqueConstraints = @UniqueConstraint(name = "uq_paper_version", columnNames = {"paper_id", "version"}))
public class PaperVersionEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "paper_id", nullable = false)
    private UUID paperId;

    @Column(name = "version", nullable = false)
    private int versionNo;

    @Column(name = "file_hash", nullable = false, length = 64)
    private String fileHash;

    @Column(name = "storage_key")
    private String storageKey;

    @Column(nullable = false, length = 10)
    private String source; // PDF or TEXT

    @Column(name = "page_count")
    private Integer pageCount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private VersionStatus status;

    @Column(name = "error_code", length = 50)
    private String errorCode;

    @Column(name = "error_message", length = 500)
    private String errorMessage;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected PaperVersionEntity() {}

    public static PaperVersionEntity create(UUID paperId, int versionNo, String fileHash,
                                            String storageKey, String source) {
        PaperVersionEntity v = new PaperVersionEntity();
        v.paperId = paperId;
        v.versionNo = versionNo;
        v.fileHash = fileHash;
        v.storageKey = storageKey;
        v.source = source;
        v.status = VersionStatus.PARSING;
        v.createdAt = Instant.now();
        return v;
    }

    public void markReady(int pages) {
        this.status = VersionStatus.READY;
        this.pageCount = pages;
        this.errorCode = null;
        this.errorMessage = null;
    }

    public void markFailed(String code, String message) {
        this.status = VersionStatus.FAILED;
        this.errorCode = code;
        this.errorMessage = message;
    }

    public UUID getId() { return id; }
    public UUID getPaperId() { return paperId; }
    public int getVersionNo() { return versionNo; }
    public String getFileHash() { return fileHash; }
    public String getStorageKey() { return storageKey; }
    public String getSource() { return source; }
    public Integer getPageCount() { return pageCount; }
    public VersionStatus getStatus() { return status; }
    public String getErrorCode() { return errorCode; }
    public String getErrorMessage() { return errorMessage; }
    public Instant getCreatedAt() { return createdAt; }
}