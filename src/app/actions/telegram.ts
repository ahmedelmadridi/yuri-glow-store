'use server';

import {
  getTelegramBotToken,
  loadTelegramSettings,
  sendTelegramTextMessage,
} from '@/lib/telegramConfig';

type NotificationCategory = 'orders' | 'security' | 'all';

async function resolveActiveChatIds(category: NotificationCategory): Promise<string[]> {
  const { settings } = await loadTelegramSettings();
  return settings.recipients
    .filter((r) => {
      if (!r.enabled) return false;
      if (category === 'orders') return r.notifyOrders;
      if (category === 'security') return r.notifySecurity;
      return true;
    })
    .map((r) => r.chatId);
}

interface PhotoPayload {
  bytes: ArrayBuffer;
  type: string;
  name: string;
}

async function sendOrderToSingleChat(
  botToken: string,
  chatId: string,
  message: string,
  photoPayload: PhotoPayload | null
): Promise<void> {
  if (!photoPayload) {
    const res = await sendTelegramTextMessage(botToken, chatId, message);
    if (!res.ok) {
      console.error(`Failed to send Telegram message to ${chatId}:`, res.error);
    }
    return;
  }

  const photoUrl = `https://api.telegram.org/bot${botToken}/sendPhoto`;
  let photoSent = false;

  try {
    // Telegram caption limit is 1024 characters
    if (message.length <= 1000) {
      const tgFormData = new FormData();
      tgFormData.append('chat_id', chatId);
      tgFormData.append('caption', message);
      tgFormData.append('parse_mode', 'HTML');
      tgFormData.append(
        'photo',
        new Blob([photoPayload.bytes], { type: photoPayload.type }),
        photoPayload.name
      );

      const response = await fetch(photoUrl, {
        method: 'POST',
        body: tgFormData,
      });

      if (response.ok) {
        photoSent = true;
      } else {
        console.error(
          `Failed to send Telegram photo with caption to ${chatId}:`,
          await response.text()
        );
      }
    }

    if (!photoSent) {
      await sendTelegramTextMessage(botToken, chatId, message);

      const photoOnlyFormData = new FormData();
      photoOnlyFormData.append('chat_id', chatId);
      photoOnlyFormData.append(
        'photo',
        new Blob([photoPayload.bytes], { type: photoPayload.type }),
        photoPayload.name
      );
      photoOnlyFormData.append('caption', '📸 إيصال التحويل المرفق بالطلب');

      const photoRes = await fetch(photoUrl, {
        method: 'POST',
        body: photoOnlyFormData,
      });

      if (!photoRes.ok) {
        console.error(
          `Failed to send Telegram photo separately to ${chatId}:`,
          await photoRes.text()
        );
      }
      photoSent = true;
    }
  } catch (photoErr) {
    console.error(`Error uploading photo to Telegram (${chatId}):`, photoErr);
  }

  if (!photoSent) {
    await sendTelegramTextMessage(botToken, chatId, message);
  }
}

export async function sendTelegramNotification(
  message: string,
  options?: { category?: NotificationCategory }
) {
  try {
    const botToken = getTelegramBotToken();
    const chatIds = await resolveActiveChatIds(options?.category ?? 'all');

    if (!botToken || chatIds.length === 0) {
      console.warn('Telegram credentials or active recipients not configured');
      return;
    }

    const results = await Promise.allSettled(
      chatIds.map((chatId) => sendTelegramTextMessage(botToken, chatId, message))
    );

    results.forEach((result, idx) => {
      if (result.status === 'fulfilled' && !result.value.ok) {
        console.error(`Failed to send Telegram message to ${chatIds[idx]}:`, result.value.error);
      } else if (result.status === 'rejected') {
        console.error(`Error sending Telegram notification to ${chatIds[idx]}:`, result.reason);
      }
    });
  } catch (error) {
    console.error('Error sending Telegram notification:', error);
  }
}

export async function sendTelegramOrder(formData: FormData) {
  try {
    const message = (formData.get('message') as string) || '';
    const photo = formData.get('photo') as File | null;

    const botToken = getTelegramBotToken();
    const chatIds = await resolveActiveChatIds('orders');

    if (!botToken || chatIds.length === 0) {
      console.warn('Telegram credentials or active order recipients not configured');
      return;
    }

    let photoPayload: PhotoPayload | null = null;
    if (photo && photo.size > 0) {
      const bytes = await photo.arrayBuffer();
      photoPayload = {
        bytes,
        type: photo.type || 'image/jpeg',
        name: photo.name || 'receipt.jpg',
      };
    }

    await Promise.allSettled(
      chatIds.map((chatId) =>
        sendOrderToSingleChat(botToken, chatId, message, photoPayload)
      )
    );
  } catch (error) {
    console.error('Error sending Telegram order:', error);
    try {
      const message = formData.get('message') as string;
      if (message) {
        await sendTelegramNotification(message, { category: 'orders' });
      }
    } catch (e) {
      console.error('Ultimate fallback failed:', e);
    }
  }
}
