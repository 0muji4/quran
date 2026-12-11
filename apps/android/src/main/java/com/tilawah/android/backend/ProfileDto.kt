package com.tilawah.android.backend

import kotlinx.serialization.Serializable

/** Must match apps/bff/src/auth/routes.ts. */
@Serializable
internal data class MeResponseBody(
    val user: AuthUserDto,
)

@Serializable
internal data class PatchProfileBody(
    val displayName: String? = null,
    val level: String? = null,
)

@Serializable
internal data class ChangeEmailBody(
    val currentPassword: String,
    val newEmail: String,
)

@Serializable
internal data class ChangePasswordBody(
    val currentPassword: String,
    val newPassword: String,
)
