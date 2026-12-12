import { OAuth2Client } from 'google-auth-library';

export interface GoogleIdentity {
  subject: string;
  email: string;
  // An unverified Google email must not link to an existing account.
  emailVerified: boolean;
  name: string | null;
  // Set on the native ID-token path; null on the web code-exchange path.
  nonce: string | null;
}

const getClientId = (): string | null => process.env.GOOGLE_OAUTH_CLIENT_ID ?? null;
const getClientSecret = (): string | null => process.env.GOOGLE_OAUTH_CLIENT_SECRET ?? null;

// Redirect URI Google expects for the popup auth-code flow
// (google.accounts.oauth2.initCodeClient with ux_mode: 'popup').
const REDIRECT_URI = 'postmessage';

const toIdentity = (
  payload:
    | { sub?: string; email?: string; email_verified?: boolean; name?: string; nonce?: string }
    | undefined
): GoogleIdentity | null => {
  if (!payload?.sub || !payload.email) return null;
  return {
    subject: payload.sub,
    email: payload.email,
    emailVerified: payload.email_verified === true,
    name: payload.name ?? null,
    nonce: payload.nonce ?? null
  };
};

// Null when the token fails verification. Throws only when Google sign-in is not configured.
export const verifyGoogleIdToken = async (idToken: string): Promise<GoogleIdentity | null> => {
  const clientId = getClientId();
  if (!clientId) throw new Error('Google sign-in is not configured');

  const client = new OAuth2Client(clientId);
  try {
    const ticket = await client.verifyIdToken({ idToken, audience: clientId });
    return toIdentity(ticket.getPayload());
  } catch {
    return null;
  }
};

// Null on any failure. Throws only when Google sign-in is not configured.
export const exchangeGoogleCode = async (code: string): Promise<GoogleIdentity | null> => {
  const clientId = getClientId();
  const clientSecret = getClientSecret();
  if (!clientId || !clientSecret) throw new Error('Google sign-in is not configured');

  const client = new OAuth2Client({ clientId, clientSecret, redirectUri: REDIRECT_URI });
  try {
    const { tokens } = await client.getToken(code);
    if (!tokens.id_token) return null;
    const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: clientId });
    return toIdentity(ticket.getPayload());
  } catch {
    return null;
  }
};
