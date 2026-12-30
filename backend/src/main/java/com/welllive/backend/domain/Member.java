package com.welllive.backend.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "members")
public class Member {
    @Id
    private UUID id;

    @Column(name = "email", nullable = false, unique = true, length = 320)
    private String email;

    @Column(length = 30, unique = true)
    private String username;

    @Column(name = "anonymous_handle", nullable = false, unique = true, updatable = false)
    private UUID anonymousHandle = UUID.randomUUID();

    public enum DisplayMode { ANONYMOUS, NAMED }

    @Enumerated(EnumType.STRING)
    @Column(name = "display_mode", nullable = false, length = 12)
    private DisplayMode displayMode = DisplayMode.ANONYMOUS;

    @Column(name = "display_name", length = 160)
    private String displayName;

    @Column(name = "display_name_key", unique = true, length = 240)
    private String displayNameKey;

    // Nullable for accounts created before names were collected.
    @Column(name = "first_name", length = 100)
    private String firstName;

    @Column(name = "last_name", length = 100)
    private String lastName;

    @Column(name = "password_hash", nullable = false, length = 100)
    private String passwordHash;

    @Column(name = "age_eligibility_confirmed_at", nullable = false)
    private Instant ageEligibilityConfirmedAt;

    @Column(name = "terms_accepted_at", nullable = false)
    private Instant termsAcceptedAt;

    @Column(name = "terms_version", nullable = false, length = 40)
    private String termsVersion;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected Member() {
    }

    public Member(
            UUID id,
            String email,
            String firstName,
            String lastName,
            String passwordHash,
            Instant ageEligibilityConfirmedAt,
            Instant termsAcceptedAt,
            String termsVersion,
            Instant createdAt) {
        this.id = id;
        this.email = email;
        this.firstName = firstName;
        this.lastName = lastName;
        this.passwordHash = passwordHash;
        this.ageEligibilityConfirmedAt = ageEligibilityConfirmedAt;
        this.termsAcceptedAt = termsAcceptedAt;
        this.termsVersion = termsVersion;
        this.createdAt = createdAt;
    }

    public void setUsername(String username) { this.username = username; }
    public String getUsername() { return username; }
    public String getAnonymousHandle() { return "Anonymous " + anonymousHandle; }
    public String getDisplayName() { return displayName; }
    public String getDisplayNameKey() { return displayNameKey; }
    public DisplayMode getDisplayMode() { return displayMode; }

    public void setDisplayName(String name, String key) {
        displayMode = name == null ? DisplayMode.ANONYMOUS : DisplayMode.NAMED;
        displayName = name;
        displayNameKey = key;
    }

    public UUID getId() {
        return id;
    }

    public String getEmail() {
        return email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public String getFirstName() { return firstName; }

    public String getLastName() { return lastName; }
}
