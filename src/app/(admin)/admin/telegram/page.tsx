import React from 'react';
import { getTelegramAdminData } from '@/app/actions/telegram-admin';
import TelegramManager from './TelegramManager';

export const revalidate = 0;

export default async function AdminTelegramPage() {
  const data = await getTelegramAdminData();

  return (
    <div>
      <div style={{ marginBottom: 'var(--spacing-xl)' }}>
        <h1 style={{ margin: 0, color: 'var(--color-primary-dark)' }}>إشعارات تليجرام</h1>
        <p style={{ margin: '6px 0 0', fontSize: '0.92rem', color: 'var(--color-text-light)' }}>
          إضافة وتعديل وإدارة حسابات تليجرام التي تستقبل إشعارات الطلبات وتنبيهات الأمان.
        </p>
      </div>

      <TelegramManager
        initialSettings={data.settings}
        botInfo={data.botInfo}
        defaultChatId={data.defaultChatId}
      />
    </div>
  );
}
