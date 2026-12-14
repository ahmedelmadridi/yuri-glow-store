import { supabaseAdmin } from '@/lib/supabaseAdmin';

export interface TelegramRecipient {
  id: string;
  label: string;
  chatId: string;
  enabled: boolean;
  notifyOrders: boolean;
  notifySecurity: boolean;
  createdAt: string;
}

export interface TelegramSettings {
  recipients: TelegramRecipient[];
}

export interface TelegramBotInfo {
  configured: boolean;
  username?: string;
  firstName?: string;
}

export const TELEGRAM_SETTINGS_KEY = 'telegram_settings';

export function getTelegramBotToken(): string {
  return (
    process.env.TELEGRAM_BOT_TOKEN ||
    '8758380465:AAGqNLIADg8xXtf_WRs5px6qwVPnYk0aeqc'
  ).trim();
}

export function getDefaultTelegramChatId(): string {
  return (process.env.TELEGRAM_CHAT_ID || '1023274394').trim();
}

export function isValidTelegramChatId(chatId: string): boolean {
  return /^-?\d{5,20}$/.test(chatId.trim());
}

export function getDefaultTelegramSettings(): TelegramSettings {
  const defaultChatId = getDefaultTelegramChatId();
  if (!defaultChatId || !isValidTelegramChatId(defaultChatId)) {
    return { recipients: [] };
  }

  return {
    recipients: [
      {
        id: 'default-primary',
        label: 'الحساب الأساسي',
        chatId: defaultChatId,
        enabled: true,
        notifyOrders: true,
        notifySecurity: true,
        createdAt: new Date(0).toISOString(),
      },
    ],
  };
}

function normalizeRecipient(raw: Partial<TelegramRecipient>, index: number): TelegramRecipient | null {
  const chatId = typeof raw.chatId === 'string' ? raw.chatId.trim() : '';
  if (!isValidTelegramChatId(chatId)) {
    return null;
  }

  const label =
    typeof raw.label === 'string' && raw.label.trim()
      ? raw.label.trim().slice(0, 60)
      : `حساب تليجرام ${index + 1}`;

  return {
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim()
        : `tg-${chatId}-${index}`,
    label,
    chatId,
    enabled: raw.enabled !== undefined ? Boolean(raw.enabled) : true,
    notifyOrders: raw.notifyOrders !== undefined ? Boolean(raw.notifyOrders) : true,
    notifySecurity: raw.notifySecurity !== undefined ? Boolean(raw.notifySecurity) : true,
    createdAt:
      typeof raw.createdAt === 'string' && raw.createdAt
        ? raw.createdAt
        : new Date().toISOString(),
  };
}

export function normalizeTelegramSettings(raw: unknown): TelegramSettings {
  if (!raw || typeof raw !== 'object') {
    return getDefaultTelegramSettings();
  }

  const obj = raw as { recipients?: unknown };
  if (!Array.isArray(obj.recipients)) {
    return getDefaultTelegramSettings();
  }

  const seenChatIds = new Set<string>();
  const recipients: TelegramRecipient[] = [];

  obj.recipients.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const normalized = normalizeRecipient(item as Partial<TelegramRecipient>, idx);
    if (!normalized) return;
    if (seenChatIds.has(normalized.chatId)) return;
    seenChatIds.add(normalized.chatId);
    recipients.push(normalized);
  });

  return { recipients };
}

export async function loadTelegramSettings(): Promise<{
  settings: TelegramSettings;
  isInitializedInDb: boolean;
}> {
  try {
    const { data, error } = await supabaseAdmin
      .from('admin_security')
      .select('value')
      .eq('key', TELEGRAM_SETTINGS_KEY)
      .maybeSingle();

    if (error || data?.value === undefined || data?.value === null) {
      return {
        settings: getDefaultTelegramSettings(),
        isInitializedInDb: false,
      };
    }

    const parsed =
      typeof data.value === 'string' ? JSON.parse(data.value) : data.value;

    return {
      settings: normalizeTelegramSettings(parsed),
      isInitializedInDb: true,
    };
  } catch {
    return {
      settings: getDefaultTelegramSettings(),
      isInitializedInDb: false,
    };
  }
}

export async function saveTelegramSettings(
  settings: TelegramSettings
): Promise<{ success: boolean; error?: string }> {
  try {
    const normalized = normalizeTelegramSettings(settings);
    const { error } = await supabaseAdmin
      .from('admin_security')
      .upsert({
        key: TELEGRAM_SETTINGS_KEY,
        value: normalized,
        updated_at: new Date().toISOString(),
      });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { success: false, error: msg };
  }
}

export async function sendTelegramTextMessage(
  botToken: string,
  chatId: string,
  message: string
): Promise<{ ok: boolean; error?: string }> {
  const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'HTML',
      }),
    });

    if (response.ok) {
      return { ok: true };
    }

    const errText = await response.text();
    // Fallback: If Telegram rejected HTML entities, send as plain text
    if (errText.includes("can't parse entities")) {
      const plainText = message.replace(/<[^>]+>/g, '');
      const retryRes = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: plainText,
        }),
      });
      if (retryRes.ok) {
        return { ok: true };
      }
      return { ok: false, error: await retryRes.text() };
    }

    return { ok: false, error: errText };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

export async function fetchTelegramBotInfo(botToken: string): Promise<TelegramBotInfo> {
  if (!botToken) {
    return { configured: false };
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/getMe`, {
      signal: AbortSignal.timeout(3500),
      cache: 'no-store',
    });
    if (!response.ok) {
      return { configured: true };
    }
    const json = (await response.json()) as {
      ok?: boolean;
      result?: { username?: string; first_name?: string };
    };
    if (json.ok && json.result) {
      return {
        configured: true,
        username: json.result.username,
        firstName: json.result.first_name,
      };
    }
    return { configured: true };
  } catch {
    return { configured: true };
  }
}

