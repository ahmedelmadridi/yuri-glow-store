export type Locale = 'ar' | 'en';

export const DEFAULT_LOCALE: Locale = 'en';
export const LOCALE_COOKIE_NAME = 'NEXT_LOCALE';
export const LOCALE_STORAGE_KEY = 'yuri_lang';

const ARABIC_SUBTAGS = new Set(['ar', 'arz']);

// Common search, SEO, social, and performance crawlers that should receive
// consistent Arabic SSR HTML + metadata on canonical root URLs.
const CRAWLER_USER_AGENT_REGEX =
  /bot|crawler|spider|slurp|mediapartners|adsbot|lighthouse|pagespeed|gtmetrix|pingdom|headlesschrome|facebookexternalhit|facebot|twitterbot|linkedinbot|whatsapp|telegrambot|slackbot|discordbot|pinterest|applebot|duckduckbot|yandex|baiduspider|semrush|ahrefs|mj12bot|dotbot|screaming frog|petalbot|bytespider|gptbot|claudebot|perplexitybot|google-inspectiontool|storebot-google/i;

export function isSupportedLocale(value: string | null | undefined): value is Locale {
  return value === 'ar' || value === 'en';
}

export function isCrawlerUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false;
  return CRAWLER_USER_AGENT_REGEX.test(userAgent);
}

/**
 * Resolves the storefront locale for an incoming HTTP request in Proxy.
 * Crawlers on canonical root URLs always receive Arabic ('ar') so HTML lang,
 * page content, and Arabic SEO metadata stay aligned.
 */
export function resolveRequestLocale({
  cookieLocale,
  acceptLanguage,
  userAgent,
}: {
  cookieLocale?: string | null;
  acceptLanguage?: string | null;
  userAgent?: string | null;
}): Locale {
  if (isCrawlerUserAgent(userAgent)) {
    return 'ar';
  }
  if (isSupportedLocale(cookieLocale)) {
    return cookieLocale;
  }
  const detected = detectLocaleWithSource(acceptLanguage);
  return detected.hasExplicitLanguage ? detected.locale : 'ar';
}

/**
 * Resolves a single BCP 47 language tag (e.g. "ar-EG", "en-US", "fr-FR")
 * to a supported storefront locale.
 * Arabic ("ar", "ar-*", "arz") -> 'ar'; English or any other language -> 'en'.
 */
export function resolveLocaleFromLanguageTag(tag: string | null | undefined): Locale {
  if (!tag) return DEFAULT_LOCALE;
  const normalized = tag.trim().toLowerCase();
  if (!normalized || normalized === '*' || normalized === 'und') {
    return DEFAULT_LOCALE;
  }

  const primarySubtag = normalized.split(/[-_]/)[0];
  return ARABIC_SUBTAGS.has(primarySubtag) ? 'ar' : DEFAULT_LOCALE;
}

/**
 * Parses an HTTP Accept-Language header and determines the locale
 * from the device's primary (highest-priority) language.
 * Also reports whether a concrete language tag was present.
 */
export function detectLocaleWithSource(acceptLanguageHeader: string | null | undefined): {
  locale: Locale;
  hasExplicitLanguage: boolean;
} {
  if (!acceptLanguageHeader) {
    return { locale: DEFAULT_LOCALE, hasExplicitLanguage: false };
  }

  const parsed = acceptLanguageHeader
    .split(',')
    .map((part, index) => {
      const segments = part.split(';').map((s) => s.trim());
      const tag = segments[0];
      if (!tag || tag === '*' || tag.toLowerCase() === 'und') {
        return null;
      }

      let q = 1;
      for (let i = 1; i < segments.length; i++) {
        const qMatch = segments[i].match(/^q\s*=\s*([0-9.]+)$/i);
        if (qMatch) {
          const parsedQ = Number.parseFloat(qMatch[1]);
          if (!Number.isNaN(parsedQ)) {
            q = parsedQ;
          }
          break;
        }
      }

      if (q <= 0) return null;
      return { tag, q, index };
    })
    .filter((entry): entry is { tag: string; q: number; index: number } => entry !== null);

  if (parsed.length === 0) {
    return { locale: DEFAULT_LOCALE, hasExplicitLanguage: false };
  }

  parsed.sort((a, b) => {
    if (b.q !== a.q) return b.q - a.q;
    return a.index - b.index;
  });

  return {
    locale: resolveLocaleFromLanguageTag(parsed[0].tag),
    hasExplicitLanguage: true,
  };
}

/**
 * Detects the locale from an HTTP Accept-Language header.
 * Arabic -> 'ar'; English or any other language / missing header -> 'en'.
 */
export function detectLocaleFromAcceptLanguage(acceptLanguageHeader: string | null | undefined): Locale {
  return detectLocaleWithSource(acceptLanguageHeader).locale;
}

export function hasNavigatorLanguage(): boolean {
  return typeof navigator !== 'undefined' && Boolean(navigator.language || navigator.languages?.[0]);
}

/**
 * Detects the locale from the browser's navigator language on the client.
 * Arabic -> 'ar'; English or any other language / unavailable -> 'en'.
 */
export function detectLocaleFromNavigator(): Locale {
  if (typeof navigator === 'undefined') return DEFAULT_LOCALE;
  const primaryLanguage = navigator.language || navigator.languages?.[0];
  return resolveLocaleFromLanguageTag(primaryLanguage);
}

/**
 * Resolves a localized storefront path (`/en/...` for English, canonical root `/...` for Arabic).
 */
export function localizeStorePath(locale: Locale, path: string): string {
  const normalized = path === '/' ? '' : path.startsWith('/') ? path : `/${path}`;
  if (locale === 'en') {
    return `/en${normalized}` || '/en';
  }
  return normalized || '/';
}
