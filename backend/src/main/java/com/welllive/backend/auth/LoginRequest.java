package com.welllive.backend.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import com.fasterxml.jackson.annotation.JsonAlias;

public record LoginRequest(
        @NotBlank @Size(max = 320) @JsonAlias("email") String identifier,
        @NotBlank @Size(max = 72) String password) {
}
