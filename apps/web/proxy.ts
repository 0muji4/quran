import createMiddleware from 'next-intl/middleware';
import { NextRequest } from 'next/server';
import { routing } from './i18n/routing';

const intlProxy = createMiddleware(routing);

// next-intl picks the locale from the path, then the locale cookie, then
// Accept-Language. The Web uses only the first two (#694), so the header is
// removed before next-intl reads it.
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.delete('accept-language');
  return intlProxy(new NextRequest(request, { headers }));
}

export const config = {
  // Skip Next internals (`_next`, `_vercel`), route handlers (`api`, `healthz`),
  // and any path with a file extension (icons, sourcemaps, etc.).
  matcher: ['/((?!api|_next|_vercel|healthz|.*\\..*).*)']
};
