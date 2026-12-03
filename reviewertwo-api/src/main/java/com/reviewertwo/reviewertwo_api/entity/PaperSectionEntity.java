package com.reviewertwo.reviewertwo_api.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "paper_sections",
        indexes = @Index(name = "ix_sections_version", columnList = "version_id"),
        uniqueConstraints = @UniqueConstraint(name = "uq_section_ord", columnNames = {"version_id", "ord"}))
public class PaperSectionEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "version_id", nullable = false)
    private UUID versionId;

    @Column(name = "ord", nullable = false)
    private int ord;

    @Column(name = "ref", nullable = false)
    private String ref; // "3.2" or "Introduction"; split parts use "3#1"

    @Column(nullable = false)
    private String heading;

    @Column(name = "page_start", nullable = false)
    private int pageStart;

    @Column(nullable = false, columnDefinition = "text")
    private String text;

    protected PaperSectionEntity() {}

    public static PaperSectionEntity of(UUID versionId, int ord, String ref, String heading,
                                        int pageStart, String text) {
        PaperSectionEntity s = new PaperSectionEntity();
        s.versionId = versionId;
        s.ord = ord;
        s.ref = ref;
        s.heading = heading;
        s.pageStart = pageStart;
        s.text = text;
        return s;
    }

    public UUID getId() { return id; }
    public UUID getVersionId() { return versionId; }
    public int getOrd() { return ord; }
    public String getRef() { return ref; }
    public String getHeading() { return heading; }
    public int getPageStart() { return pageStart; }
    public String getText() { return text; }
}