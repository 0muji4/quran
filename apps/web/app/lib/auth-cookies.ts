import 'server-only';
import { cookies } from 'next/headers';

// Server Actions turn the access cookie into a bearer header, so the Web's
// cookies are independent of the BFF's.
export const ACCESS_COOKIE = 'tilawah-access';
export const REFRESH_COOKIE = 'tilawah-refresh';

const ACCESS_MAX_AGE_S = 15 * 60; // 15 min
const REFRESH_MAX_AGE_S = 30 * 24 * 60 * 60; // 30 days

const isProd = (): boolean => process.env.NODE_ENV === 'production';

const baseCookieOptions = () => ({
  httpOnly: true,
  secure: isProd(),
  sameSite: 'lax' as const,
  path: '/'
});

export const setAuthCookies = async (input: {
  accessToken: string;
  refreshToken: string;
}): Promise<void> => {
  const store = await cookies();
  store.set(ACCESS_COOKIE, input.accessToken, {
    ...baseCookieOptions(),
    maxAge: ACCESS_MAX_AGE_S
  });
  store.set(REFRESH_COOKIE, input.refreshToken, {
    ...baseCookieOptions(),
    maxAge: REFRESH_MAX_AGE_S
  });
};

export const clearAuthCookies = async (): Promise<void> => {
  const store = await cookies();
  store.delete(ACCESS_COOKIE);
  store.delete(REFRESH_COOKIE);
};

export const readAccessToken = async (): Promise<string | null> => {
  const store = await cookies();
  return store.get(ACCESS_COOKIE)?.value ?? null;
};

export const readRefreshToken = async (): Promise<string | null> => {
  const store = await cookies();
  return store.get(REFRESH_COOKIE)?.value ?? null;
};
