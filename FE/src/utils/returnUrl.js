const EXACT_ALLOWED_ROUTES = new Set([
  '/',
  '/locations',
  '/booking',
  '/dashboard',
  '/history',
  '/admin',
]);

const REJECTED_AUTH_ROUTES = new Set(['/login', '/register']);

/**
 * Validate and sanitize returnUrl query parameters for post-login redirection.
 * Mirrors getSafeReturnUrl in public/js/auth.js for React Router paths:
 * - Blocks cross-origin URLs, protocol-relative //, /// tricks, control chars, and backslashes \
 * - Rejects /login and /register to avoid loops
 * - Supports /dashboard, /locations, /history, /admin, /booking, /booking/:locationId
 * - Preserves safe ?locationId= on /booking
 */
export function getSafeReturnUrl(rawTarget, defaultTarget = '/dashboard') {
  if (!rawTarget || typeof rawTarget !== 'string') {
    return defaultTarget;
  }

  const trimmed = rawTarget.trim();
  if (!trimmed) {
    return defaultTarget;
  }

  if (
    /[\r\n\t\0]/.test(trimmed) ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\')
  ) {
    return defaultTarget;
  }

  try {
    const baseOrigin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'http://localhost:5173';
    const baseHref = `${baseOrigin}/`;

    // Require relative path beginning with single "/" or same-origin URL
    const candidate = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    if (!trimmed.startsWith('/') && /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)) {
      const explicitParsed = new URL(trimmed);
      if (explicitParsed.origin !== baseOrigin) {
        return defaultTarget;
      }
    }

    const parsed = new URL(
      /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed) ? trimmed : candidate,
      baseHref
    );

    if (parsed.origin !== baseOrigin) {
      return defaultTarget;
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return defaultTarget;
    }
    if (
      parsed.pathname.includes('\\') ||
      parsed.search.includes('\\') ||
      parsed.pathname.startsWith('//') ||
      /[\r\n\t]/.test(parsed.pathname)
    ) {
      return defaultTarget;
    }

    const cleanPathname =
      parsed.pathname.length > 1 ? parsed.pathname.replace(/\/+$/, '') : parsed.pathname;

    if (REJECTED_AUTH_ROUTES.has(cleanPathname)) {
      return defaultTarget;
    }

    if (cleanPathname.startsWith('/booking/')) {
      const remainder = cleanPathname.slice('/booking/'.length);
      if (!remainder || remainder.includes('/')) {
        return defaultTarget;
      }
      return `/booking/${encodeURIComponent(decodeURIComponent(remainder))}`;
    }

    if (cleanPathname === '/booking') {
      const locId = parsed.searchParams.get('locationId');
      if (locId && locId.trim()) {
        return `/booking?locationId=${encodeURIComponent(locId.trim())}`;
      }
      return '/booking';
    }

    if (!EXACT_ALLOWED_ROUTES.has(cleanPathname)) {
      return defaultTarget;
    }

    return cleanPathname;
  } catch {
    return defaultTarget;
  }
}

export default getSafeReturnUrl;
