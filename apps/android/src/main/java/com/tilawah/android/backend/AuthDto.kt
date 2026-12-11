package com.tilawah.android.backend

import kotlinx.serialization.Serializable

/** Must match apps/bff/src/auth/routes.ts. */
@Serializable
internal data class SignInRequest(
    val email: String,
    val password: String,
)

@Serializable
internal data class SignUpRequest(
    val email: String,
    val password: String,
    val displayName: String? = null,
    val level: String? = null,
)

@Serializable
internal data class AuthResponseDto(
    val accessToken: String,
    val refreshToken: String,
    val user: AuthUserDto,
    val reactivated: Boolean? = null,
)

@Serializable
internal data class AuthUserDto(
    val id: String,
    val email: String,
    val displayName: String? = null,
    val createdAt: String? = null,
    val level: String? = null,
    val passwordChangedAt: String? = null,
)

@Serializable
internal data class GoogleSignInRequest(
    val idToken: String,
)

@Serializable
internal data class NonceResponseDto(
    val nonce: String,
)

@Serializable
internal data class RefreshTokenRequest(
    val refreshToken: String,
)

@Serializable
internal data class RefreshResponseDto(
    val accessToken: String,
    val refreshToken: String,
)

/** The BFF returns no user on refresh, so the session keeps the one it has. */
data class RefreshedTokens(
    val accessToken: String,
    val refreshToken: String,
)

@Serializable
internal data class AuthErrorDto(
    val error: String? = null,
)

/**
 * `createdAt` and `level` are nullable, so sessions saved without them still
 * decode.
 */
data class AuthUser(
    val id: String,
    val email: String,
    val displayName: String?,
    val createdAt: String? = null,
    val level: String? = null,
    val passwordChangedAt: String? = null,
)

/** `reactivated` is true when sign-in restored a soft-deleted account. */
data class AuthSessionPayload(
    val accessToken: String,
    val refreshToken: String,
    val user: AuthUser,
    val reactivated: Boolean = false,
)
