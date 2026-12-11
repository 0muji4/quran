package com.tilawah.android.backend

import com.tilawah.android.app.AppConfig
import com.tilawah.android.app.AppError
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException

interface ProfileService {

    suspend fun fetchCurrentUser(): AuthUser

    /**
     * Null leaves a field unchanged. All null skips the request and fetches the
     * current user.
     */
    suspend fun updateProfile(displayName: String?, level: String?): AuthUser

    /**
     * Throws [AppError.InvalidCredentials] on a wrong current password and
     * [AppError.EmailInUse] when another account has the address.
     */
    suspend fun updateEmail(currentPassword: String, newEmail: String): AuthUser

    /** Other devices stay signed in. */
    suspend fun updatePassword(currentPassword: String, newPassword: String)

    /**
     * Signing in within 30 days restores the account. The caller clears the
     * local session.
     */
    suspend fun deleteAccount()
}

class HttpProfileService(
    private val http: AuthedHttpClient,
    private val baseUrl: String = AppConfig.restBaseUrl,
    private val json: Json = ProfileJson,
) : ProfileService {

    override suspend fun fetchCurrentUser(): AuthUser =
        execute(
            request = Request.Builder()
                .url("${baseUrl}auth/me")
                .header("Accept", "application/json")
                .get()
                .build(),
            operation = "profile.fetch",
            parseSuccess = ::parseUser,
        )

    override suspend fun updateProfile(displayName: String?, level: String?): AuthUser {
        if (displayName == null && level == null) {
            return fetchCurrentUser()
        }
        val body = json.encodeToString(
            PatchProfileBody.serializer(),
            PatchProfileBody(displayName = displayName, level = level),
        )
        return execute(
            request = Request.Builder()
                .url("${baseUrl}auth/me")
                .header("Accept", "application/json")
                .patch(body.toRequestBody(JSON_MEDIA))
                .build(),
            operation = "profile.update",
            parseSuccess = ::parseUser,
        )
    }

    override suspend fun updateEmail(currentPassword: String, newEmail: String): AuthUser {
        val body = json.encodeToString(
            ChangeEmailBody.serializer(),
            ChangeEmailBody(currentPassword = currentPassword, newEmail = newEmail),
        )
        return execute(
            request = Request.Builder()
                .url("${baseUrl}auth/me/email")
                .header("Accept", "application/json")
                .post(body.toRequestBody(JSON_MEDIA))
                .build(),
            operation = "profile.email",
            parseSuccess = ::parseUser,
        )
    }

    override suspend fun updatePassword(currentPassword: String, newPassword: String) {
        val body = json.encodeToString(
            ChangePasswordBody.serializer(),
            ChangePasswordBody(currentPassword = currentPassword, newPassword = newPassword),
        )
        execute(
            request = Request.Builder()
                .url("${baseUrl}auth/me/password")
                .header("Accept", "application/json")
                .post(body.toRequestBody(JSON_MEDIA))
                .build(),
            operation = "profile.password",
            parseSuccess = { _, _ -> Unit },
        )
    }

    override suspend fun deleteAccount() {
        execute(
            request = Request.Builder()
                .url("${baseUrl}auth/me")
                .header("Accept", "application/json")
                .delete()
                .build(),
            operation = "profile.delete",
            parseSuccess = { _, _ -> Unit },
        )
    }

    private suspend fun <T> execute(
        request: Request,
        operation: String,
        parseSuccess: (payload: String, operation: String) -> T,
    ): T {
        val response = try {
            http.send(request)
        } catch (cause: AppError) {
            throw cause
        } catch (cause: IOException) {
            throw AppError.Network(cause)
        } catch (cause: Throwable) {
            throw AppError.BackendUnavailable(operation, cause)
        }
        return response.use { resp ->
            val payload = resp.body.string()
            when (resp.code) {
                in 200..299 -> parseSuccess(payload, operation)
                400 -> throw AppError.ValidationFailed(parseErrorMessage(payload) ?: "invalid input")
                // Profile re-checks answer 422, so a 401 always means the
                // access token is no longer good.
                401 -> throw AppError.InvalidCredentials
                409 -> throw AppError.EmailInUse
                422 -> throw AppError.InvalidCredentials
                429 -> throw AppError.TooManyRequests
                else -> throw AppError.BackendUnavailable(operation)
            }
        }
    }

    private fun parseUser(payload: String, operation: String): AuthUser =
        try {
            val dto = json.decodeFromString(MeResponseBody.serializer(), payload).user
            AuthUser(
                id = dto.id,
                email = dto.email,
                displayName = dto.displayName,
                createdAt = dto.createdAt,
                level = dto.level,
            )
        } catch (_: SerializationException) {
            throw AppError.BackendUnavailable("$operation.parse")
        }

    private fun parseErrorMessage(payload: String): String? = try {
        json.decodeFromString(AuthErrorDto.serializer(), payload).error
    } catch (_: SerializationException) {
        null
    }

    private companion object {
        val JSON_MEDIA = "application/json; charset=utf-8".toMediaType()
    }
}

internal val ProfileJson: Json = Json {
    ignoreUnknownKeys = true
    encodeDefaults = false
    explicitNulls = false
}
