// The codes the BFF returns with every error, beside its English `error`
// message (#704). Clients name the error in their own language from the code
// and never parse the message, which is for logs and developers. A code keeps
// its meaning once released; a new case gets a new code.
export const API_ERROR_CODES = [
  'account_pending_deletion',
  'authentication_required',
  'current_password_incorrect',
  'email_in_use',
  'google_credential_invalid',
  'google_link_required',
  'google_unavailable',
  'invalid_credentials',
  'invalid_request',
  'not_found',
  'reference_audio_unavailable',
  'refresh_token_invalid',
  'scoring_limit_reached',
  'server_error',
  'too_many_requests',
  'upload_not_found',
  'user_not_found'
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

/** The body of every BFF error response. */
export interface ApiErrorBody {
  /** For logs and developers; clients do not show or parse it. */
  error: string;
  code: ApiErrorCode;
}

export const isApiErrorCode = (value: unknown): value is ApiErrorCode =>
  typeof value === 'string' && (API_ERROR_CODES as readonly string[]).includes(value);
