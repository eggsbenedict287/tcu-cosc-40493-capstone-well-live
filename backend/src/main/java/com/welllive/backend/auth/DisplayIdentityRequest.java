package com.welllive.backend.auth;

import com.welllive.backend.domain.Member;
import com.welllive.backend.error.ApiException;
import org.springframework.http.HttpStatus;

import java.util.Map;
import java.util.regex.Pattern;

public record DisplayIdentityRequest(Member.DisplayMode mode, String displayName) {
    private static final Pattern CONTACT = Pattern.compile(
            "(?iu)@|https?://|www\\.|\\b[\\p{L}\\p{N}-]+\\.[\\p{L}]{2,63}\\b|(?:\\p{Nd}[ ().+-]*){7}");

    String validatedName() {
        if (mode == null) throw invalid("Choose Anonymous or Use a display name.");
        if (mode == Member.DisplayMode.ANONYMOUS) {
            return null;
        }
        if (displayName == null || displayName.codePoints().anyMatch(cp ->
                Character.isISOControl(cp) || cp == 0x2028 || cp == 0x2029)) {
            throw invalid("Enter a display name without line breaks or control characters.");
        }
        String name = displayName.replaceAll("(?U)^\\s+|\\s+$", "");
        if (name.isEmpty() || name.codePointCount(0, name.length()) > 40) {
            throw invalid("Use between 1 and 40 characters for your display name.");
        }
        if (CONTACT.matcher(name).find()) throw invalid("Leave contact details out of your display name.");
        return name;
    }

    static ApiException unavailable() {
        return new ApiException(HttpStatus.CONFLICT, "DISPLAY_NAME_UNAVAILABLE",
                "That display name is already in use.", Map.of("displayName", "Choose a different display name."));
    }

    private static ApiException invalid(String message) {
        return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "VALIDATION_FAILED", message,
                Map.of("displayName", message));
    }
}
