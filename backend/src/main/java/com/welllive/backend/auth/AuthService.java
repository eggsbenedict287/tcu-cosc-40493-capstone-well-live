package com.welllive.backend.auth;

import com.welllive.backend.domain.Member;
import com.welllive.backend.error.ApiException;
import com.welllive.backend.repository.MemberRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.time.Clock;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

@Service
public class AuthService {
    private final MemberRepository members;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;
    private final String termsVersion;

    public AuthService(
            MemberRepository members,
            PasswordEncoder passwordEncoder,
            Clock clock,
            @Value("${app.security.terms-version}") String termsVersion) {
        this.members = members;
        this.passwordEncoder = passwordEncoder;
        this.clock = clock;
        this.termsVersion = termsVersion;
    }

    @Transactional
    public MemberPrincipal register(RegisterRequest request) {
        if (request.password().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "VALIDATION_FAILED",
                    "One or more fields are invalid.", java.util.Map.of("password",
                    "Password must not exceed the supported password length."));
        }
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        String username = request.username().toLowerCase(Locale.ROOT);
        if (members.existsByEmailIgnoreCase(email) || members.existsByUsername(username)) {
            throw accountConflict();
        }

        Instant now = clock.instant();
        Member member = new Member(UUID.randomUUID(), email, request.firstName(), request.lastName(),
                passwordEncoder.encode(request.password()),
                now, now, termsVersion, now);
        member.setUsername(username);
        if (request.identity() != null) {
            applyIdentity(member, request.identity());
        }
        try {
            members.saveAndFlush(member);
        } catch (DataIntegrityViolationException exception) {
            throw accountConflict();
        }
        return new MemberPrincipal(member.getId(), member.getEmail(), member.getPasswordHash());
    }

    @Transactional(readOnly = true)
    public AuthResponse currentMember(UUID memberId) {
        Member member = members.findById(memberId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED",
                        "Sign in is required."));
        return AuthResponse.from(member);
    }

    @Transactional
    public AuthResponse updateIdentity(UUID memberId, DisplayIdentityRequest request) {
        Member member = members.findByIdForUpdate(memberId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED", "Sign in is required."));
        applyIdentity(member, request);
        try {
            members.flush();
        } catch (DataIntegrityViolationException conflict) {
            throw DisplayIdentityRequest.unavailable();
        }
        return AuthResponse.from(member);
    }

    private void applyIdentity(Member member, DisplayIdentityRequest request) {
        String name = request.validatedName();
        String key = name == null ? null : Normalizer.normalize(name, Normalizer.Form.NFC).toLowerCase(Locale.ROOT);
        if (key != null && !key.equals(member.getDisplayNameKey()) && members.existsByDisplayNameKey(key)) {
            throw DisplayIdentityRequest.unavailable();
        }
        member.setDisplayName(name, key);
    }

    private static ApiException accountConflict() {
        return new ApiException(HttpStatus.CONFLICT, "ACCOUNT_UNAVAILABLE",
                "The account could not be created with those details.");
    }
}
