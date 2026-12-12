package com.tilawah.android.storage

import com.tilawah.android.backend.AuthSessionPayload
import com.tilawah.android.backend.AuthUser
import kotlinx.coroutines.flow.Flow
import kotlinx.serialization.Serializable

interface AuthSession {

    fun sessionFlow(): Flow<StoredSession?>

    /** Not persisted: a fresh launch never shows the banner again. */
    fun reactivationNotice(): Flow<Boolean>

    suspend fun save(payload: AuthSessionPayload)

    /** No-op without a session. */
    suspend fun updateUser(user: AuthUser)

    suspend fun acknowledgeReactivationNotice()

    /** No-op without a session. */
    suspend fun updateTokens(accessToken: String, refreshToken: String)

    suspend fun clear()
}

/** One JSON string under one key, so save and clear are atomic for readers. */
@Serializable
data class StoredSession(
    val accessToken: String,
    val refreshToken: String,
    val user: StoredAuthUser,
)

@Serializable
data class StoredAuthUser(
    val id: String,
    val email: String,
    val displayName: String? = null,
    val createdAt: String? = null,
    val level: String? = null,
    val passwordChangedAt: String? = null,
)

fun AuthSessionPayload.toStored(): StoredSession = StoredSession(
    accessToken = accessToken,
    refreshToken = refreshToken,
    user = StoredAuthUser(
        id = user.id,
        email = user.email,
        displayName = user.displayName,
        createdAt = user.createdAt,
        level = user.level,
        passwordChangedAt = user.passwordChangedAt,
    ),
)

fun StoredSession.toAuthUser(): AuthUser = AuthUser(
    id = user.id,
    email = user.email,
    displayName = user.displayName,
    createdAt = user.createdAt,
    level = user.level,
    passwordChangedAt = user.passwordChangedAt,
)
