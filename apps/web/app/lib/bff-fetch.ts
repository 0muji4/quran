import 'server-only';
import { fetchWithTracing } from '../telemetry/helpers';
import { logger } from '../telemetry/logger';
import {
  clearAuthCookies,
  readAccessToken,
  readRefreshToken,
  setAuthCookies
} from './auth-cookies';

// Not imported from actions.ts, which is 'use server'.
const BFF_BASE_URL = process.env.BFF_BASE_URL ?? 'http://localhost:4000';

// On a 401, refreshes once and retries; if that fails, clears the auth cookies
// so renders stop looping on stale credentials. Skips /auth/*: a 401 from
// /auth/login means a wrong password, and /auth/refresh must not recurse.
export const bffFetch = async (
  url: string,
  options?: Parameters<typeof fetch>[1]
): Promise<Response> => {
  const initialToken = await readAccessToken();
  const initial = await fetchWithBearer(url, options, initialToken);
  if (initial.status !== 401 || isAuthEndpoint(url)) return initial;

  const refreshed = await tryRefreshAccessToken();
  if (!refreshed) {
    await clearAuthCookies();
    return initial;
  }
  return fetchWithBearer(url, options, refreshed);
};

const fetchWithBearer = async (
  url: string,
  options: Parameters<typeof fetch>[1] | undefined,
  accessToken: string | null
): Promise<Response> => {
  const headers: Record<string, string> = {
    ...((options?.headers as Record<string, string> | undefined) ?? {})
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  return fetchWithTracing(url, { ...options, headers });
};

const isAuthEndpoint = (url: string): boolean => url.includes('/auth/');

// The BFF rotates the refresh token on every call, so both cookies are written.
const tryRefreshAccessToken = async (): Promise<string | null> => {
  const refreshToken = await readRefreshToken();
  if (!refreshToken) return null;
  try {
    const response = await fetchWithTracing(`${BFF_BASE_URL}/auth/refresh`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken })
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      accessToken?: unknown;
      refreshToken?: unknown;
    };
    if (
      typeof payload.accessToken !== 'string' ||
      payload.accessToken.length === 0 ||
      typeof payload.refreshToken !== 'string' ||
      payload.refreshToken.length === 0
    ) {
      return null;
    }
    await setAuthCookies({
      accessToken: payload.accessToken,
      refreshToken: payload.refreshToken
    });
    return payload.accessToken;
  } catch (error) {
    logger.error('bffFetch: refresh failed', { error: (error as Error).message });
    return null;
  }
};
