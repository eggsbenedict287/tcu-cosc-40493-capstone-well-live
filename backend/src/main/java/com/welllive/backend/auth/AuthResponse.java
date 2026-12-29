package com.welllive.backend.auth;

import com.welllive.backend.domain.Member;
import java.util.UUID;

public record AuthResponse(UUID memberId, String email, String firstName, String lastName,
                           String username, Identity identity) {
    public record Identity(Member.DisplayMode mode, String displayName, String anonymousHandle) {}

    static AuthResponse from(Member member) {
        return new AuthResponse(member.getId(), member.getEmail(), member.getFirstName(), member.getLastName(),
                member.getUsername(), new Identity(member.getDisplayMode(), member.getDisplayName(), member.getAnonymousHandle()));
    }
}
