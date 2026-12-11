package com.tilawah.android.backend

import com.apollographql.apollo.api.http.HttpRequest
import com.apollographql.apollo.api.http.HttpResponse
import com.apollographql.apollo.network.http.HttpInterceptor
import com.apollographql.apollo.network.http.HttpInterceptorChain
import com.tilawah.android.app.AppError
import com.tilawah.android.storage.AuthSession
import kotlinx.coroutines.flow.first

/**
 * [DefaultAuthedHttpClient] for GraphQL. Without a session the request goes out
 * without a header, so public queries still work.
 */
class BearerAuthInterceptor(
    private val authSession: AuthSession,
    private val tokenRefresher: TokenRefresher? = null,
) : HttpInterceptor {

    override suspend fun intercept(
        request: HttpRequest,
        chain: HttpInterceptorChain,
    ): HttpResponse {
        val initialToken = authSession.sessionFlow().first()?.accessToken
        val first = chain.proceed(request.withBearer(initialToken))
        if (first.statusCode != 401 || tokenRefresher == null) {
            return first
        }

        // Consume the 401 body before retrying so the underlying transport
        // doesn't leak the response stream.
        first.body?.close()

        val rotated = try {
            tokenRefresher.refresh()
        } catch (cause: AppError.InvalidCredentials) {
            authSession.clear()
            throw cause
        }

        val second = chain.proceed(request.withBearer(rotated.accessToken))
        if (second.statusCode == 401) {
            second.body?.close()
            authSession.clear()
            throw AppError.InvalidCredentials
        }
        return second
    }

    private fun HttpRequest.withBearer(token: String?): HttpRequest =
        if (token == null) {
            this
        } else {
            newBuilder().addHeader("Authorization", "Bearer $token").build()
        }
}
