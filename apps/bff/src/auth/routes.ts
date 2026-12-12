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
  // Web sends `code`; native sends `idToken`.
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
    createdAt: string;
    // Null when the user never chose a level.
    level: UserLevel | null;
    passwordChangedAt: string | null;
  };
  // True only when this sign-in restored a soft-deleted account.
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
    // A soft-deleted account still holds its email under the UNIQUE constraint.
    const existing = await findUserByEmail(email, { includeDeleted: true });
    if (existing) {
      if (existing.deletedAt !== null) {
        // A soft-deleted account is restored by signing in, not by signing up.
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
    // No min(8): accounts from before the 8-character rule must still be able
    // to change their email.
    currentPassword: z.string().min(1).max(128),
    newEmail: z.string().email().max(254)
  })
});

const changePasswordSchema = z.object({
  body: z.object({
    // No min(8): accounts from before the 8-character rule must still be able
    // to change their password.
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(8).max(128)
  })
});

const patchMeSchema = z.object({
  body: z
    .object({
      displayName: z.string().min(1).max(64).optional(),
      level: z.enum(VALID_LEVELS).optional()
    })
    .refine((body) => body.displayName !== undefined || body.level !== undefined, {
      message: 'at least one field must be present'
    })
});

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

/// 422, not 401, on a wrong current password: clients treat a 401 as an
/// expired access token and sign the user out.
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

/// 422 on a wrong current password, for the same reason as /auth/me/email.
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

/// The caller clears the auth cookies: this route has no cookie context.
authRouter.delete('/auth/me', async (req: AuthedRequest, res) => {
  const session = requireAuth(req, res);
  if (!session) return;
  try {
    const deleted = await softDeleteUser(session.id);
    if (!deleted) {
      return sendError(res, 404, 'user_not_found', 'user not found');
    }
    // After the soft delete, so a token issued between the two queries is revoked too.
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
      // A soft-deleted account can sign in to reactivate.
      const user = await findUserByEmail(email, { includeDeleted: true });
      // Verify even when the user is missing, so timing does not reveal whether the email exists.
      const stored = user?.passwordHash ?? '';
      const ok = stored ? await verifyPassword(password, stored) : false;

      if (!user || !ok) {
        return sendError(res, 401, 'invalid_credentials', 'invalid email or password');
      }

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

  // The token must carry a nonce we issued and have not consumed, else it may be a replay.
  if (idToken) {
    if (!identity.nonce || !(await consumeNonce(identity.nonce))) {
      logger.warn('auth.google.nonce_rejected');
      return sendError(res, 401, 'google_credential_invalid', 'invalid Google credential');
    }
  }

  try {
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

    // Only a verified Google email links, else it could claim someone else's account.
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
