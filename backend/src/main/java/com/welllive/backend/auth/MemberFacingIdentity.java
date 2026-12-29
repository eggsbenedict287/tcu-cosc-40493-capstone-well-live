package com.welllive.backend.auth;

import com.welllive.backend.domain.Member;

/** Presentation fields for future member-facing callers. */
public record MemberFacingIdentity(String label) {
    public static MemberFacingIdentity from(Member member) {
        return new MemberFacingIdentity(member.getDisplayMode() == Member.DisplayMode.NAMED
                ? member.getDisplayName() : member.getAnonymousHandle());
    }
}
