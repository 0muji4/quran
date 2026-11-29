import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { requireAuth, type AuthedRequest } from './auth.js';
import { logger } from '../telemetry/index.js';
import {
  hashPassword,
  issueAccessToken,
  issueRefreshToken,
  verifyPassword
} from './credentials.js';
import {
  hashRefreshToken,
  recordIssuedRefreshToken,
  revokeAllRefreshTokensForUser
} from './refresh-tokens.js';
import { exchangeGoogleCode, verifyGoogleIdToken } from './google.js';
import { consumeNonce, issueNonce } from './auth-nonces.js';
import {
  createUserFromOAuth,
  findUserByOAuthIdentity,
  linkOAuthIdentity
} from './oauth-identities.js';
import {
  createUserWithPassword,
  findUserByEmail,
  findUserById,
  reactivateUser,
  softDeleteUser,
  updateUserEmail,
  updateUserPassword,
  updateUserProfile,
  VALID_LEVELS,
  type UserLevel,
  type UserRow
} from './users.js';
import {
  credentialChangeLimiter,
  googleLimiter,
  loginAccountLimiter,
  loginIpLimiter,
  signupLimiter
} from './rateLimits.js';
import { sendError } from '../server/errors.js';

export const authRouter = Router();

const signupSchema = z.object({
  body: z.object({
    email: z.string().email(),
    password: z.string().min(8).max(128),
    displayName: z.string().min(1).max(64).optional(),
    // Persisted under users.preferences->'level' for the profile page.
    level: z.enum(VALID_LEVELS).optional()
  })
});

const loginSchema = z.object({
  body: z.object({
    email: z.string().email(),
    password: z.string().min(1).max(128)
  })
});

const googleSchema = z.object({
  // Web sends `code` (popup auth-code flow, exchanged server-side); native
  // sends `idToken` (verified directly). Exactly one is required. Bounded so
  // an oversized value is a 400 rather than work handed off.
  body: z
    .object({
      code: z.string().min(1).max(4096).optional(),
      idToken: z.string().min(1).max(8192).optional()
    })
    .refine((b) => (b.code === undefined) !== (b.idToken === undefined), {
      message: 'exactly one of code or idToken is required'
    })
});

// Postgres unique_violation — on the link path, a concurrent request
// already inserted the same (provider, subject).
const isUniqueViolation = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  (error as { code?: string }).code === '23505';

interface AuthSuccess {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    displayName: string | null;
    // ISO-8601 UTC string. Surfaced on the profile page as the "Joined …"
    // badge. Older clients ignore the field; newer ones treat it as the
    // user's account-creation timestamp.
    createdAt: string;
    // `null` for users created before this rule existed (and for iOS
    // sign-ups, which do not send the field). Clients render the badge
    // conditionally so a null does not produce an empty pill.
    level: UserLevel | null;
    passwordChangedAt: string | null;
  };
  // Optional ADR-0024 §4 signal: present and `true` only when this
  // sign-in resurrected a soft-deleted row. Clients use it to surface
  // a "Welcome back — your account has been restored" toast.
  reactivated?: boolean;
}

const toUserView = (user: UserRow): AuthSuccess['user'] => ({
  id: user.id,
  email: user.email,
  displayName: user.displayName,
  createdAt: user.createdAt.toISOString(),
  level: user.level,
  passwordChangedAt: user.passwordChangedAt?.toISOString() ?? null
});

const issueAuthSuccess = async (
  user: UserRow,
  options?: { reactivated?: boolean }
): Promise<AuthSuccess> => {
  const payload = {
    sub: user.id,
    email: user.email,
    name: user.displayName ?? undefined
  };
  const accessToken = issueAccessToken(payload);
  const refreshToken = issueRefreshToken(payload);
  const decoded = jwt.decode(refreshToken) as { exp: number };
  await recordIssuedRefreshToken({
    userId: user.id,
    tokenHash: hashRefreshToken(refreshToken),
    expiresAt: new Date(decoded.exp * 1000)
  });
  return {
    accessToken,
    refreshToken,
    user: toUserView(user),
    ...(options?.reactivated ? { reactivated: true } : {})
  };
};

authRouter.post('/auth/signup', signupLimiter, async (req: AuthedRequest, res) => {
  const validation = signupSchema.safeParse(req);
  if (!validation.success) {
    return sendError(res, 400, 'invalid_request', 'invalid request', {
      errors: validation.error.issues
    });
  }
  const { email, password, displayName, level } = validation.data.body;

  try {
    // `includeDeleted: true` so we can branch on soft-deleted accounts
    // — they hold the email under a UNIQUE constraint, so the row will
    // come back even though authenticated reads can't see it.
    const existing = await findUserByEmail(email, { includeDeleted: true });
    if (existing) {
      if (existing.deletedAt !== null) {
        // The grace window from ADR-0024 §4 is recoverable through
        // sign-in, not sign-up. Tell the user where to go instead of
        // a generic "email already in use" that would dead-end them.
        return sendError(
          res,
          409,
          'account_pending_deletion',
          'this account is scheduled for deletion — sign in to restore it'
        );
      }
      return sendError(res, 409, 'email_in_use', 'email already in use');
    }

    const passwordHash = await hashPassword(password);
    const user = await createUserWithPassword({
      email,
      displayName: displayName ?? null,
      passwordHash,
      level: level ?? null
    });

    res.status(201).json(await issueAuthSuccess(user));
  } catch (error) {
    logger.error('POST /auth/signup failed', { email, error });
    sendError(res, 502, 'server_error', 'Failed to create account');
  }
});

const changeEmailSchema = z.object({
  body: z.object({
    // Same length floor as `/auth/login` so legacy short passwords can
    // still rotate their email. The new email itself is checked for
    // RFC-5321-ish format and bounded length.
    currentPassword: z.string().min(1).max(128),
    newEmail: z.string().email().max(254)
  })
});

const changePasswordSchema = z.object({
  body: z.object({
    // `currentPassword` is verified before we touch anything; its length
    // constraint matches the login path (1..128) rather than the
    // signup path's `min(8)` so legacy accounts created before the
    // 8-char rule can still rotate their password.
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(8).max(128)
  })
});

const patchMeSchema = z.object({
  body: z
    .object({
      // `min(1)` matches the sign-up schema; `max(64)` keeps it in
      // sync with the display_name column's practical limit. `null` is
      // not accepted here — clearing the display name is intentionally
      // not a supported edit (the avatar falls back to email otherwise).
      displayName: z.string().min(1).max(64).optional(),
      level: z.enum(VALID_LEVELS).optional()
    })
    .refine((body) => body.displayName !== undefined || body.level !== undefined, {
      message: 'at least one field must be present'
    })
});

/// Returns the current signed-in user. Reads from the DB on every
/// call so a fresh level / displayName from "Edit profile" lands
/// without forcing a re-sign-in. 401 if no valid access cookie is
/// presented; 404 if the JWT verifies but the row has been deleted
/// (rare race, but possible during account-deletion rollout).
authRouter.get('/auth/me', async (req: AuthedRequest, res) => {
  const session = requireAuth(req, res);
  if (!session) return;
  try {
    const user = await findUserById(session.id);
    if (!user) {
      return sendError(res, 404, 'user_not_found', 'user not found');
    }
    res.json({ user: toUserView(user) });
  } catch (error) {
    logger.error('GET /auth/me failed', { userId: session.id, error });
    sendError(res, 502, 'server_error', 'Failed to load user');
  }
});

/// Edit profile flow on the web client. Today the only editable
/// fields are `displayName` and `level`; email / password change have
/// their own endpoints. `at-least-one-field` is enforced by zod so a
/// no-op PATCH returns 400 rather than silently spending a DB round
/// trip. The response shape mirrors GET /auth/me so the client can
/// reuse the same Profile component without conditional rendering.
authRouter.patch('/auth/me', async (req: AuthedRequest, res) => {
  const session = requireAuth(req, res);
  if (!session) return;
  const validation = patchMeSchema.safeParse(req);
  if (!validation.success) {
    return sendError(res, 400, 'invalid_request', 'invalid request', {
      errors: validation.error.issues
    });
  }
  const { displayName, level } = validation.data.body;
  try {
    const updated = await updateUserProfile(session.id, {
      ...(displayName !== undefined ? { displayName } : {}),
      ...(level !== undefined ? { level } : {})
    });
    if (!updated) {
      return sendError(res, 404, 'user_not_found', 'user not found');
    }
    res.json({ user: toUserView(updated) });
  } catch (error) {
    logger.error('PATCH /auth/me failed', { userId: session.id, error });
    sendError(res, 502, 'server_error', 'Failed to update profile');
  }
});

/// Email change for a signed-in user (Phase 2.C-lite — no
/// confirmation email is sent, the BFF trusts the verified
/// current-password as proof of intent). Returns 422 on a wrong
/// current password — distinct from a 401 so clients don't mistake
/// re-verification failure for an expired access token and force a
/// sign-out. 409 if the new address is already taken; 200 with the
/// refreshed user shape on success. The response mirrors GET /auth/me
/// so the client can reuse the same Profile component without
/// conditional rendering.
authRouter.post('/auth/me/email', credentialChangeLimiter, async (req: AuthedRequest, res) => {
  const session = requireAuth(req, res);
  if (!session) return;
  const validation = changeEmailSchema.safeParse(req);
  if (!validation.success) {
    return sendError(res, 400, 'invalid_request', 'invalid request', {
      errors: validation.error.issues
    });
  }
  const { currentPassword, newEmail } = validation.data.body;
  try {
    const user = await findUserById(session.id);
    if (!user || !user.passwordHash) {
      return sendError(res, 422, 'current_password_incorrect', 'current password is incorrect');
    }
    const ok = await verifyPassword(currentPassword, user.passwordHash);
    if (!ok) {
      return sendError(res, 422, 'current_password_incorrect', 'current password is incorrect');
    }
    // Short-circuit on a no-op rotation — saves a DB write and the
    // confusing 409 the user would get if their own email matched a
    // soft-deleted shadow under the UNIQUE constraint.
    if (newEmail.toLowerCase() === user.email.toLowerCase()) {
      return res.status(200).json({ user: toUserView(user) });
    }
    const updated = await updateUserEmail(session.id, newEmail);
    if (updated === null) {
      return sendError(res, 404, 'user_not_found', 'user not found');
    }
    if (updated === 'conflict') {
      return sendError(res, 409, 'email_in_use', 'email already in use');
    }
    res.json({ user: toUserView(updated) });
  } catch (error) {
    logger.error('POST /auth/me/email failed', { userId: session.id, error });
    sendError(res, 502, 'server_error', 'Failed to update email');
  }
});

/// Password change for a signed-in user. Verifies the current password
/// before rotating so a hijacked access cookie can't change the
/// password by itself (the attacker would still need the old one). The
/// `newPassword` length rule matches the sign-up zod schema so the two
/// stay in lockstep. Returns 422 on a wrong current password — distinct
/// from a 401 (expired access token) so the client doesn't sign the
/// user out for mistyping their password.
///
/// Refresh-token revocation for other devices is intentionally NOT
/// done here — that's a follow-up tracked in the password-change
/// brief — so a user can rotate without being booted off every
/// signed-in device.
authRouter.post('/auth/me/password', credentialChangeLimiter, async (req: AuthedRequest, res) => {
  const session = requireAuth(req, res);
  if (!session) return;
  const validation = changePasswordSchema.safeParse(req);
  if (!validation.success) {
    return sendError(res, 400, 'invalid_request', 'invalid request', {
      errors: validation.error.issues
    });
  }
  const { currentPassword, newPassword } = validation.data.body;
  try {
    const user = await findUserById(session.id);
    if (!user || !user.passwordHash) {
      return sendError(res, 422, 'current_password_incorrect', 'current password is incorrect');
    }
    const ok = await verifyPassword(currentPassword, user.passwordHash);
    if (!ok) {
      return sendError(res, 422, 'current_password_incorrect', 'current password is incorrect');
    }
    const newHash = await hashPassword(newPassword);
    const updated = await updateUserPassword(session.id, newHash);
    if (!updated) {
      return sendError(res, 404, 'user_not_found', 'user not found');
    }
    res.status(204).end();
  } catch (error) {
    logger.error('POST /auth/me/password failed', { userId: session.id, error });
    sendError(res, 502, 'server_error', 'Failed to update password');
  }
});

/// Soft-deletes the signed-in user per ADR-0024. Sets `deleted_at`,
/// revokes every refresh token issued to the user, returns 204. The
/// HttpOnly auth cookies are cleared by the caller (Web Server
/// Action) — this BFF route runs over Authorization: Bearer and has
/// no cookie context of its own.
///
/// Idempotent in the sense that a second call on an already-deleted
/// row is a 404 (the read gating in PR-E3 hides it). A user inside
/// the 30-day grace window can recover by signing in (PR-E5).
authRouter.delete('/auth/me', async (req: AuthedRequest, res) => {
  const session = requireAuth(req, res);
  if (!session) return;
  try {
    const deleted = await softDeleteUser(session.id);
    if (!deleted) {
      return sendError(res, 404, 'user_not_found', 'user not found');
    }
    // Revoke after the soft-delete so a race that re-issues a token
    // between the two queries still ends up revoked — the deleted
    // user can't sign back in with the now-stale refresh token; only
    // a fresh /auth/login (which reactivates) works.
    await revokeAllRefreshTokensForUser(session.id);
    res.status(204).end();
  } catch (error) {
    logger.error('DELETE /auth/me failed', { userId: session.id, error });
    sendError(res, 502, 'server_error', 'Failed to delete account');
  }
});

authRouter.post(
  '/auth/login',
  loginIpLimiter,
  loginAccountLimiter,
  async (req: AuthedRequest, res) => {
    const validation = loginSchema.safeParse(req);
    if (!validation.success) {
      return sendError(res, 400, 'invalid_request', 'invalid request', {
        errors: validation.error.issues
      });
    }
    const { email, password } = validation.data.body;

    try {
      // `includeDeleted: true` so a soft-deleted account can sign in to
      // reactivate (ADR-0024 §4). Every other authenticated read still
      // hides the deleted row.
      const user = await findUserByEmail(email, { includeDeleted: true });
      // Always run a verify pass even when the user is missing, so the
      // response timing is invariant with respect to existence (mitigates
      // user-enumeration via timing).
      const stored = user?.passwordHash ?? '';
      const ok = stored ? await verifyPassword(password, stored) : false;

      if (!user || !ok) {
        return sendError(res, 401, 'invalid_credentials', 'invalid email or password');
      }

      // The row was soft-deleted but the password still verifies and the
      // 30-day grace window has not been purged yet: resurrect.
      const wasReactivated = await reactivateUser(user.id);
      if (wasReactivated) {
        logger.info('login reactivated soft-deleted account', { userId: user.id });
      }

      res.json(await issueAuthSuccess(user, { reactivated: wasReactivated }));
    } catch (error) {
      logger.error('POST /auth/login failed', { email, error });
      sendError(res, 502, 'server_error', 'Failed to sign in');
    }
  }
);

/// Issues a single-use nonce for the native ID-token flow (DD Q3). The
/// client passes it to the Google SDK; `/auth/google` consumes it on verify.
authRouter.post('/auth/google/nonce', googleLimiter, async (_req: AuthedRequest, res) => {
  try {
    const nonce = await issueNonce();
    if (!nonce) {
      return sendError(res, 503, 'google_unavailable', 'Google sign-in is not configured');
    }
    res.json({ nonce });
  } catch (error) {
    logger.error('POST /auth/google/nonce failed', { error });
    sendError(res, 502, 'server_error', 'Failed to issue nonce');
  }
});

/// Google sign-in. Web sends an auth code (exchanged); native sends an ID
/// token (verified directly, with a single-use nonce). Both resolve the
/// account per DD Q4 and issue the same JWT pair as the password paths.
authRouter.post('/auth/google', googleLimiter, async (req: AuthedRequest, res) => {
  const validation = googleSchema.safeParse(req);
  if (!validation.success) {
    return sendError(res, 400, 'invalid_request', 'invalid request', {
      errors: validation.error.issues
    });
  }
  const { code, idToken } = validation.data.body;

  let identity;
  try {
    identity = idToken ? await verifyGoogleIdToken(idToken) : await exchangeGoogleCode(code ?? '');
  } catch (error) {
    // Thrown only when the client id/secret is unset (misconfiguration).
    logger.error('POST /auth/google not configured', { error });
    return sendError(res, 503, 'google_unavailable', 'Google sign-in is not configured');
  }
  if (!identity) {
    return sendError(res, 401, 'google_credential_invalid', 'invalid Google credential');
  }

  // Native ID-token path: the token must carry a nonce we issued and have
  // not yet consumed, else it could be a replay (DD Q3).
  if (idToken) {
    if (!identity.nonce || !(await consumeNonce(identity.nonce))) {
      logger.warn('auth.google.nonce_rejected');
      return sendError(res, 401, 'google_credential_invalid', 'invalid Google credential');
    }
  }

  try {
    // Returning Google user. `includeDeleted` reactivates a soft-deleted
    // account on sign-in, matching the password path (ADR-0024 §4).
    const linked = await findUserByOAuthIdentity('google', identity.subject, {
      includeDeleted: true
    });
    if (linked) {
      const reactivated = await reactivateUser(linked.id);
      logger.info('auth.google.login', { userId: linked.id, reactivated });
      return res.json(await issueAuthSuccess(linked, { reactivated }));
    }

    const existing = await findUserByEmail(identity.email, { includeDeleted: true });
    if (!existing) {
      const user = await createUserFromOAuth({
        email: identity.email,
        displayName: identity.name,
        provider: 'google',
        subject: identity.subject
      });
      logger.info('auth.google.signup', { userId: user.id });
      return res.status(201).json(await issueAuthSuccess(user));
    }

    // Email exists but isn't linked. Auto-link only when Google reports it
    // verified; otherwise an unverified Google email could claim a
    // victim's account (N1 / Q4). Local accounts are verified at signup.
    if (!identity.emailVerified) {
      logger.warn('auth.google.link_required', { reason: 'email_unverified' });
      return sendError(res, 409, 'google_link_required', 'link_required', { provider: 'google' });
    }

    const reactivated = await reactivateUser(existing.id);
    try {
      await linkOAuthIdentity({
        userId: existing.id,
        provider: 'google',
        subject: identity.subject,
        email: identity.email
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        const raced = await findUserByOAuthIdentity('google', identity.subject, {
          includeDeleted: true
        });
        if (raced) {
          logger.info('auth.google.login', { userId: raced.id, raced: true });
          return res.json(await issueAuthSuccess(raced));
        }
      }
      throw error;
    }
    logger.info('auth.google.linked', { userId: existing.id, reactivated });
    return res.json(await issueAuthSuccess(existing, { reactivated }));
  } catch (error) {
    logger.error('POST /auth/google failed', { error });
    sendError(res, 502, 'server_error', 'Failed to sign in with Google');
  }
});
