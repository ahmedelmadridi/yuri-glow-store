'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth';
import {
  TelegramBotInfo,
  TelegramRecipient,
  TelegramSettings,
  fetchTelegramBotInfo,
  getDefaultTelegramChatId,
  getTelegramBotToken,
  isValidTelegramChatId,
  loadTelegramSettings,
  normalizeTelegramSettings,
  saveTelegramSettings,
  sendTelegramTextMessage,
} from '@/lib/telegramConfig';

export interface DiscoveredTelegramChat {
  chatId: string;
  title: string;
  username?: string;
  type: 'private' | 'group' | 'supergroup' | 'channel';
  lastDate: number;
}

export async function getTelegramAdminData(): Promise<{
  settings: TelegramSettings;
  isInitializedInDb: boolean;
  botInfo: TelegramBotInfo;
  defaultChatId: string;
}> {
  await requireAdmin();
  const botToken = getTelegramBotToken();
  const [{ settings, isInitializedInDb }, botInfo] = await Promise.all([
    loadTelegramSettings(),
    fetchTelegramBotInfo(botToken),
  ]);

  return {
    settings,
    isInitializedInDb,
    botInfo,
    defaultChatId: getDefaultTelegramChatId(),
  };
}

export async function updateTelegramRecipientsAction(
  recipients: TelegramRecipient[]
): Promise<{ success: boolean; settings?: TelegramSettings; error?: string }> {
  await requireAdmin();

  if (!Array.isArray(recipients)) {
    return { success: false, error: 'بيانات الحسابات غير صالحة.' };
  }

  const seen = new Set<string>();
  for (const r of recipients) {
    const cleanId = (r.chatId || '').trim();
    if (!isValidTelegramChatId(cleanId)) {
      return {
        success: false,
        error: `رقم Chat ID غير صالح ("${cleanId}"). يجب أن يكون أرقاماً فقط (ويمكن أن يبدأ بـ - للمجموعات).`,
      };
    }
    if (seen.has(cleanId)) {
      return {
        success: false,
        error: `رقم Chat ID مكرر (${cleanId}). كل حساب يجب أن يكون له رقم مختلف.`,
      };
    }
    seen.add(cleanId);
  }

  const normalized = normalizeTelegramSettings({ recipients });
  const saveRes = await saveTelegramSettings(normalized);
  if (!saveRes.success) {
    return {
      success: false,
      error: saveRes.error || 'تعذر حفظ الإعدادات في قاعدة البيانات.',
    };
  }

  revalidatePath('/admin/telegram');
  return { success: true, settings: normalized };
}

function translateTelegramError(rawError?: string): string {
  const err = (rawError || '').toLowerCase();
  if (err.includes('chat not found')) {
    return 'الحساب غير موجود أو لم يضغط Start (/start) في البوت بعد. افتح البوت من هذا الحساب واضغط Start ثم أعد المحاولة.';
  }
  if (err.includes('bot was blocked') || err.includes('user is deactivated')) {
    return 'تم حظر البوت من هذا الحساب أو الحساب غير نشط.';
  }
  if (err.includes('forbidden')) {
    return 'البوت لا يملك صلاحية الإرسال لهذا الحساب أو المجموعة. تأكد من بدء المحادثة مع البوت أو إضافته للمجموعة.';
  }
  return rawError || 'تعذر إرسال الرسالة التجريبية.';
}

export async function sendTestTelegramAction(
  chatId: string,
  label?: string
): Promise<{ success: boolean; error?: string }> {
  await requireAdmin();

  const cleanId = (chatId || '').trim();
  if (!isValidTelegramChatId(cleanId)) {
    return { success: false, error: 'رقم Chat ID غير صالح.' };
  }

  const botToken = getTelegramBotToken();
  if (!botToken) {
    return { success: false, error: 'توكن البوت غير مضبوط في الخادم.' };
  }

  const timeFormatted = new Date().toLocaleString('ar-EG', { timeZone: 'Africa/Cairo' });
  const safeLabel = (label || 'حساب تليجرام').replace(/[<>&]/g, '');
  const testMessage = [
    '✅ <b>رسالة تجريبية - Yuri Glow</b>',
    '',
    `الحساب: <b>${safeLabel}</b>`,
    `Chat ID: <code>${cleanId}</code>`,
    `🕒 الوقت: ${timeFormatted}`,
    '',
    'تم ربط هذا الحساب بنجاح لاستقبال إشعارات لوحة التحكم.',
  ].join('\n');

  const res = await sendTelegramTextMessage(botToken, cleanId, testMessage);
  if (!res.ok) {
    return { success: false, error: translateTelegramError(res.error) };
  }

  return { success: true };
}

export async function discoverTelegramChatsAction(): Promise<{
  success: boolean;
  chats: DiscoveredTelegramChat[];
  error?: string;
}> {
  await requireAdmin();

  const botToken = getTelegramBotToken();
  if (!botToken) {
    return { success: false, chats: [], error: 'توكن البوت غير مضبوط.' };
  }

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${botToken}/getUpdates?limit=40&allowed_updates=${encodeURIComponent(
        JSON.stringify(['message', 'my_chat_member', 'channel_post'])
      )}`,
      {
        signal: AbortSignal.timeout(5000),
        cache: 'no-store',
      }
    );

    const payload = (await response.json()) as {
      ok?: boolean;
      description?: string;
      result?: Array<{
        message?: {
          date?: number;
          chat?: {
            id?: number;
            type?: string;
            title?: string;
            username?: string;
            first_name?: string;
            last_name?: string;
          };
        };
        my_chat_member?: {
          date?: number;
          chat?: {
            id?: number;
            type?: string;
            title?: string;
            username?: string;
            first_name?: string;
            last_name?: string;
          };
        };
        channel_post?: {
          date?: number;
          chat?: {
            id?: number;
            type?: string;
            title?: string;
            username?: string;
          };
        };
      }>;
    };

    if (!payload.ok) {
      const desc = (payload.description || '').toLowerCase();
      if (desc.includes('webhook')) {
        return {
          success: false,
          chats: [],
          error:
            'البوت مربوط بـ Webhook خارجي حالياً، لذا استخدم بوت @userinfobot أو @myidbot على تليجرام للحصول على رقم Chat ID وأدخله يدوياً.',
        };
      }
      return {
        success: false,
        chats: [],
        error: payload.description || 'تعذر قراءة الرسائل الأخيرة من تليجرام.',
      };
    }

    const chatMap = new Map<string, DiscoveredTelegramChat>();

    (payload.result || []).forEach((update) => {
      const container = update.message || update.my_chat_member || update.channel_post;
      const chat = container?.chat;
      if (!chat || chat.id === undefined) return;

      const chatId = String(chat.id);
      const chatType =
        chat.type === 'group' || chat.type === 'supergroup' || chat.type === 'channel'
          ? chat.type
          : 'private';

      const fullName = [
        'first_name' in chat ? chat.first_name : undefined,
        'last_name' in chat ? chat.last_name : undefined,
      ]
        .filter(Boolean)
        .join(' ')
        .trim();

      const title =
        chat.title || fullName || (chat.username ? `@${chat.username}` : `حساب ${chatId}`);

      const dateVal = container?.date || 0;
      const existing = chatMap.get(chatId);
      if (!existing || dateVal >= existing.lastDate) {
        chatMap.set(chatId, {
          chatId,
          title,
          username: chat.username,
          type: chatType,
          lastDate: dateVal,
        });
      }
    });

    const chats = Array.from(chatMap.values()).sort((a, b) => b.lastDate - a.lastDate);
    return { success: true, chats };
  } catch (err: unknown) {
    return {
      success: false,
      chats: [],
      error:
        err instanceof Error
          ? `تعذر الاتصال بخوادم تليجرام: ${err.message}`
          : 'تعذر الاتصال بخوادم تليجرام.',
    };
  }
}
