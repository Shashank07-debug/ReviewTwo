package com.reviewertwo.reviewertwo_api.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "otp_codes", indexes = @Index(name = "ix_otp_email", columnList = "email,created_at"))
public class OtpCodeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private String email;

    @Column(name = "code_hash", nullable = false, length = 100)
    private String codeHash;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(nullable = false)
    private int attempts;

    @Column(nullable = false)
    private boolean consumed;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected OtpCodeEntity() {}

    public static OtpCodeEntity create(String email, String codeHash, Instant expiresAt) {
        OtpCodeEntity o = new OtpCodeEntity();
        o.email = email;
        o.codeHash = codeHash;
        o.expiresAt = expiresAt;
        o.createdAt = Instant.now();
        return o;
    }

    public void recordFailure() { this.attempts++; }
    public void markConsumed() { this.consumed = true; }

    public UUID getId() { return id; }
    public String getEmail() { return email; }
    public String getCodeHash() { return codeHash; }
    public Instant getExpiresAt() { return expiresAt; }
    public int getAttempts() { return attempts; }
    public boolean isConsumed() { return consumed; }
    public Instant getCreatedAt() { return createdAt; }
}