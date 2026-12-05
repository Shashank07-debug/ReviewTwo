package com.reviewertwo.reviewertwo_api.entity;

import com.reviewertwo.reviewertwo_api.enums.AuthProvider;
import jakarta.persistence.Column;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "users")
public class UserEntity {

    @Id
    private UUID id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(name = "password_hash")
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AuthProvider provider;

    @Column(name = "provider_id")
    private String providerId;

    // default true: accounts that already exist count as verified
    @Column(name = "email_verified", nullable = false, columnDefinition = "boolean default true")
    private boolean emailVerified;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected UserEntity() {
    }

    private UserEntity(String name, String email, String passwordHash,
                       AuthProvider provider, String providerId) {
        this.id = UUID.randomUUID();
        this.name = name;
        this.email = email;
        this.passwordHash = passwordHash;
        this.provider = provider;
        this.providerId = providerId;
        this.emailVerified = provider != AuthProvider.LOCAL; // OAuth emails are verified by the provider
        this.createdAt = Instant.now();
    }

    public static UserEntity local(String name, String email, String passwordHash) {
        return new UserEntity(name, email, passwordHash, AuthProvider.LOCAL, null);
    }

    public static UserEntity oauth(String name, String email, AuthProvider provider, String providerId) {
        return new UserEntity(name, email, null, provider, providerId);
    }

    public void markEmailVerified() {
        this.emailVerified = true;
    }

    /** Abandoned signup being retried: replace the unverified credentials. */
    public void resetUnverifiedLocal(String name, String passwordHash) {
        this.name = name;
        this.passwordHash = passwordHash;
    }

    /** A provider that verified this email takes over an unverified local signup, dropping its password. */
    public void claimByVerifiedProvider(AuthProvider provider, String providerId) {
        this.passwordHash = null;
        this.provider = provider;
        this.providerId = providerId;
        this.emailVerified = true;
    }

    public UUID getId() { return id; }
    public String getName() { return name; }
    public String getEmail() { return email; }
    public String getPasswordHash() { return passwordHash; }
    public AuthProvider getProvider() { return provider; }
    public String getProviderId() { return providerId; }
    public boolean isEmailVerified() { return emailVerified; }
    public Instant getCreatedAt() { return createdAt; }
}