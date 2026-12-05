"use client";

import React, { createContext, useContext, useState, useEffect } from 'react';
import { ar } from '@/dictionaries/ar';
import { en } from '@/dictionaries/en';
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE_NAME,
  LOCALE_STORAGE_KEY,
  Locale,
  detectLocaleFromNavigator,
  hasNavigatorLanguage,
  isSupportedLocale,
} from '@/lib/locale';

export type { Locale };

interface LanguageContextType {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  t: (path: string, params?: Record<string, string | number>) => string;
  dict: typeof ar;
  isRTL: boolean;
  dir: 'rtl' | 'ltr';
}

const dictionaries: Record<Locale, typeof ar> = { ar, en };

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

function getCookieLocale(): Locale | null {
  if (typeof document === 'undefined') return null;
  const escapedName = LOCALE_COOKIE_NAME.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${escapedName}=([^;]+)`));
  const value = match?.[1]?.trim();
  return isSupportedLocale(value) ? value : null;
}

function writeLocaleCookie(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE_NAME}=${locale}; path=/; max-age=31536000; SameSite=Lax`;
}

function applyDocumentLocale(locale: Locale) {
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
}

function getNestedString(source: unknown, keys: string[]): string | null {
  let current: unknown = source;
  for (const key of keys) {
    if (current && typeof current === 'object' && key in current) {
      current = (current as Record<string, unknown>)[key];
    } else {
      return null;
    }
  }
  return typeof current === 'string' ? current : null;
}

export function LanguageProvider({
  children,
  initialLocale = DEFAULT_LOCALE,
  hasServerLocale = false,
}: {
  children: React.ReactNode;
  initialLocale?: Locale;
  hasServerLocale?: boolean;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  useEffect(() => {
    const syncLocale = (preferNavigator = false) => {
      const currentPath = window.location.pathname;
      if (currentPath === '/en' || currentPath.startsWith('/en/')) {
        setLocaleState('en');
        applyDocumentLocale('en');
        return;
      }

      const savedStorage = localStorage.getItem(LOCALE_STORAGE_KEY);
      if (isSupportedLocale(savedStorage)) {
        setLocaleState(savedStorage);
        applyDocumentLocale(savedStorage);
        if (getCookieLocale() !== savedStorage) {
          writeLocaleCookie(savedStorage);
        }
        return;
      }

      const cookieLocale = getCookieLocale();
      if (cookieLocale) {
        setLocaleState(cookieLocale);
        applyDocumentLocale(cookieLocale);
        return;
      }

      const resolvedLocale =
        (preferNavigator || !hasServerLocale) && hasNavigatorLanguage()
          ? detectLocaleFromNavigator()
          : initialLocale;

      setLocaleState(resolvedLocale);
      applyDocumentLocale(resolvedLocale);
    };

    syncLocale(false);

    const handleLanguageChange = () => syncLocale(true);
    window.addEventListener('languagechange', handleLanguageChange);
    return () => window.removeEventListener('languagechange', handleLanguageChange);
  }, [initialLocale, hasServerLocale]);

  const setLocale = (newLocale: Locale) => {
    setLocaleState(newLocale);
    localStorage.setItem(LOCALE_STORAGE_KEY, newLocale);
    writeLocaleCookie(newLocale);
    applyDocumentLocale(newLocale);
  };

  const toggleLocale = () => {
    const next = locale === 'ar' ? 'en' : 'ar';
    setLocale(next);
  };

  const dict = dictionaries[locale] || dictionaries[DEFAULT_LOCALE];
  const isRTL = locale === 'ar';
  const dir: 'rtl' | 'ltr' = isRTL ? 'rtl' : 'ltr';

  const t = (path: string, params?: Record<string, string | number>): string => {
    const keys = path.split('.');
    const fallbackDict = locale === 'en' ? dictionaries.ar : dictionaries.en;
    const resolved =
      getNestedString(dict, keys) ?? getNestedString(fallbackDict, keys);

    if (resolved === null) {
      return path;
    }

    if (params) {
      let result = resolved;
      for (const [pKey, pVal] of Object.entries(params)) {
        result = result.replace(new RegExp(`\\{${pKey}\\}`, 'g'), String(pVal));
      }
      return result;
    }

    return resolved;
  };

  return (
    <LanguageContext.Provider value={{ locale, setLocale, toggleLocale, t, dict, isRTL, dir }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    // Graceful fallback for components rendered outside provider
    return {
      locale: DEFAULT_LOCALE,
      setLocale: () => {},
      toggleLocale: () => {},
      t: (path: string) => path,
      dict: en,
      isRTL: false,
      dir: 'ltr' as const,
    };
  }
  return context;
}
