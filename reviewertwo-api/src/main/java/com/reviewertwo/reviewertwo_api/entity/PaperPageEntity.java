package com.reviewertwo.reviewertwo_api.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "paper_pages",
        uniqueConstraints = @UniqueConstraint(name = "uq_page", columnNames = {"version_id", "page_no"}))
public class PaperPageEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "version_id", nullable = false)
    private UUID versionId;

    @Column(name = "page_no", nullable = false)
    private int pageNo;

    @Column(nullable = false, columnDefinition = "text")
    private String text;

    protected PaperPageEntity() {}

    public static PaperPageEntity of(UUID versionId, int pageNo, String text) {
        PaperPageEntity p = new PaperPageEntity();
        p.versionId = versionId;
        p.pageNo = pageNo;
        p.text = text;
        return p;
    }

    public UUID getId() { return id; }
    public UUID getVersionId() { return versionId; }
    public int getPageNo() { return pageNo; }
    public String getText() { return text; }
}