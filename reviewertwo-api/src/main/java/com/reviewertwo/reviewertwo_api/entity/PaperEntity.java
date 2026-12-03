package com.reviewertwo.reviewertwo_api.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "papers", indexes = @Index(name = "ix_papers_user", columnList = "user_id"))
public class PaperEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(nullable = false)
    private String title;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected PaperEntity() {}

    public static PaperEntity create(UUID userId, String title) {
        PaperEntity p = new PaperEntity();
        p.userId = userId;
        p.title = title;
        p.createdAt = Instant.now();
        return p;
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public String getTitle() { return title; }
    public Instant getCreatedAt() { return createdAt; }
}