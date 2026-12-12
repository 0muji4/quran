import Apollo
import ApolloAPI
import Foundation

// Both are `GraphQLInterceptor`s because only a `GraphQLRequest` can be handed
// back to the chain as a `RequestChain.Retry`. `ResponseCodeInterceptor` turns
// the 401 into a thrown `ResponseCodeError`, which `RefreshOn401Interceptor`
// catches; the retry restarts the chain, so `BearerAuthInterceptor` reads the
// rotated token. The `X-Tilawah-Auth-Retried` header makes a second 401 sign
// out instead of looping.

struct BearerAuthInterceptor: GraphQLInterceptor {
  let tokenStore: TokenStore

  func intercept<Request: GraphQLRequest>(
    request: Request,
    next: NextInterceptorFunction<Request>
  ) async throws -> InterceptorResultStream<Request> {
    var request = request
    if let tokens = tokenStore.loadTokens() {
      // Replace rather than append so the retried request after a
      // refresh ends up with exactly one Authorization header pointing
      // at the rotated access token.
      request.addHeader(name: "Authorization", value: "Bearer \(tokens.accessToken)")
    }
    return await next(request)
  }
}

struct RefreshOn401Interceptor: GraphQLInterceptor {
  static let retryHeaderName = "X-Tilawah-Auth-Retried"

  let refresher: TokenRefresher
  let onSignOut: @MainActor () -> Void

  func intercept<Request: GraphQLRequest>(
    request: Request,
    next: NextInterceptorFunction<Request>
  ) async throws -> InterceptorResultStream<Request> {
    await next(request).mapErrors { [refresher, onSignOut] error in
      guard
        let responseCodeError = error as? ResponseCodeInterceptor.ResponseCodeError,
        responseCodeError.response.statusCode == 401
      else {
        throw error
      }

      if request.additionalHeaders[Self.retryHeaderName] != nil {
        // The rotated token was also rejected — refresh path is dead,
        // cut the session and surface the original 401.
        await onSignOut()
        throw error
      }

      do {
        _ = try await refresher.refresh()
      } catch AppError.invalidCredentials {
        // The refresh token was revoked or replayed. Any other error is
        // transient and surfaces as is.
        await onSignOut()
        throw AppError.invalidCredentials
      }

      var retried = request
      retried.addHeader(name: Self.retryHeaderName, value: "1")
      throw RequestChain<Request>.Retry(request: retried)
    }
  }
}

/// `InterceptorProvider` that puts the two auth interceptors ahead of
/// Apollo's default GraphQL interceptors. `RefreshOn401Interceptor`'s
/// `Retry` then reaches the chain without passing through the defaults.
struct AuthInterceptorProvider: InterceptorProvider {
  let tokenStore: TokenStore
  let refresher: TokenRefresher
  let onSignOut: @MainActor () -> Void

  func graphQLInterceptors<Operation: GraphQLOperation>(
    for operation: Operation
  ) -> [any GraphQLInterceptor] {
    [
      BearerAuthInterceptor(tokenStore: tokenStore),
      RefreshOn401Interceptor(refresher: refresher, onSignOut: onSignOut)
    ] + DefaultInterceptorProvider.shared.graphQLInterceptors(for: operation)
  }
}
