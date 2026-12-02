import { ar } from '@/dictionaries/ar';
import { en } from '@/dictionaries/en';

export type EgyptianPhoneStatus =
  | 'empty'
  | 'valid'
  | 'incomplete'
  | 'non_egyptian_code'
  | 'invalid_egyptian_format';

export interface EgyptianPhoneValidation {
  status: EgyptianPhoneStatus;
  /** Input normalized to ASCII digits with optional leading '+' and separators stripped. */
  compact: string;
  /** Canonical 11-digit Egyptian mobile number (e.g. 01012345678) when valid. */
  normalizedLocal: string | null;
}

const EGYPTIAN_MOBILE_LOCAL_REGEX = /^01[0125]\d{8}$/;
const PARTIAL_TYPING_PREFIXES = new Set(['+', '+2', '0', '00', '002', '01', '2']);

/** Convert Arabic-Indic and Eastern Arabic-Indic numerals to ASCII digits. */
function toAsciiDigits(value: string): string {
  return value
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

/** Normalize phone text by converting localized digits and stripping formatting markers. */
export function normalizePhoneInput(rawPhone: string): string {
  return toAsciiDigits(rawPhone || '')
    .trim()
    .replace(/[\s\-().\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '');
}

function isNonEgyptianCountryCode(compact: string): boolean {
  if (compact.startsWith('+')) {
    if (compact.length === 1 || compact === '+2') {
      return false;
    }
    return !compact.startsWith('+20');
  }

  if (compact.startsWith('00')) {
    if (compact.length <= 2 || compact === '002') {
      return false;
    }
    return !compact.startsWith('0020');
  }

  // Catch common international country codes typed without '+' or '00' (e.g. 966..., 971..., 44..., 212...)
  return /^(?:[3-9]\d|2[1-9])/.test(compact);
}

/**
 * Validate an Egyptian mobile phone number and distinguish non-Egyptian country codes
 * from incomplete or malformed Egyptian numbers.
 */
export function validateEgyptianPhone(rawPhone: string): EgyptianPhoneValidation {
  const compact = normalizePhoneInput(rawPhone);

  if (!compact) {
    return { status: 'empty', compact, normalizedLocal: null };
  }

  if (!/^\+?\d*$/.test(compact)) {
    return { status: 'invalid_egyptian_format', compact, normalizedLocal: null };
  }

  if (isNonEgyptianCountryCode(compact)) {
    return { status: 'non_egyptian_code', compact, normalizedLocal: null };
  }

  if (PARTIAL_TYPING_PREFIXES.has(compact) || /^[3-9]$/.test(compact)) {
    return { status: 'incomplete', compact, normalizedLocal: null };
  }

  let local = compact;
  let hasEgyptCode = false;

  if (compact.startsWith('+20')) {
    local = compact.slice(3);
    hasEgyptCode = true;
  } else if (compact.startsWith('0020')) {
    local = compact.slice(4);
    hasEgyptCode = true;
  } else if (compact.startsWith('20')) {
    local = compact.slice(2);
    hasEgyptCode = true;
  }

  if (hasEgyptCode) {
    if (local === '' || local === '0') {
      return { status: 'incomplete', compact, normalizedLocal: null };
    }
    if (!local.startsWith('0')) {
      local = '0' + local;
    }
  } else {
    if (!compact.startsWith('01')) {
      return { status: 'invalid_egyptian_format', compact, normalizedLocal: null };
    }
  }

  if (local.length >= 2 && !local.startsWith('01')) {
    return { status: 'invalid_egyptian_format', compact, normalizedLocal: null };
  }

  if (local.length >= 3 && !/^01[0125]/.test(local)) {
    return { status: 'invalid_egyptian_format', compact, normalizedLocal: null };
  }

  if (local.length < 11) {
    return { status: 'incomplete', compact, normalizedLocal: null };
  }

  if (local.length > 11 || !EGYPTIAN_MOBILE_LOCAL_REGEX.test(local)) {
    return { status: 'invalid_egyptian_format', compact, normalizedLocal: null };
  }

  return {
    status: 'valid',
    compact,
    normalizedLocal: local,
  };
}

/** Return the localized user-facing error message for a failed Egyptian phone check. */
export function getEgyptianPhoneErrorMessage(
  status: EgyptianPhoneStatus,
  locale: 'ar' | 'en' = 'ar'
): string {
  const dict = locale === 'en' ? en.checkout : ar.checkout;
  if (status === 'non_egyptian_code') {
    return dict.phoneNonEgyptianError;
  }
  return dict.phoneInvalidEgyptianError;
}
