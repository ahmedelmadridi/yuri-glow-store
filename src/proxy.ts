import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { LOCALE_COOKIE_NAME, resolveRequestLocale } from '@/lib/locale';
import { verifySessionToken, ADMIN_COOKIE_NAME } from '@/lib/session';

async function handleAdminAuth(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  const adminSession = request.cookies.get(ADMIN_COOKIE_NAME);

  if (pathname === '/admin/login') {
    if (adminSession?.value) {
      const isValid = await verifySessionToken(adminSession.value);
      if (isValid) {
        return NextResponse.redirect(new URL('/admin', request.url));
      }
    }
    return NextResponse.next();
  }

  if (!adminSession?.value) {
    return NextResponse.redirect(new URL('/admin/login', request.url));
  }

  const isValid = await verifySessionToken(adminSession.value);
  if (!isValid) {
    const response = NextResponse.redirect(new URL('/admin/login', request.url));
    response.cookies.delete(ADMIN_COOKIE_NAME);
    return response;
  }

  return NextResponse.next();
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return handleAdminAuth(request);
  }

  // Redirect explicit /ar prefix to canonical root URLs to prevent duplicate indexing
  if (pathname === '/ar' || pathname.startsWith('/ar/')) {
    if (request.method === 'GET' || request.method === 'HEAD') {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = pathname === '/ar' ? '/' : pathname.slice(3);
      return NextResponse.redirect(redirectUrl, 308);
    }
  }

  // Explicit /en routes are served directly
  if (pathname === '/en' || pathname.startsWith('/en/')) {
    return NextResponse.next();
  }

  // Internally rewrite canonical storefront paths to /[locale]/... so each
  // language variant can be statically prerendered and ISR-cached.
  const locale = resolveRequestLocale({
    cookieLocale: request.cookies.get(LOCALE_COOKIE_NAME)?.value,
    acceptLanguage: request.headers.get('accept-language'),
    userAgent: request.headers.get('user-agent'),
  });

  const rewriteUrl = request.nextUrl.clone();
  rewriteUrl.pathname = `/${locale}${pathname === '/' ? '' : pathname}`;
  return NextResponse.rewrite(rewriteUrl);
}

export const config = {
  matcher: [
    // Skip API routes, Next.js internals, Vercel analytics, and files with extensions
    '/((?!api|_next|_vercel|.*\\..*).*)',
  ],
};
