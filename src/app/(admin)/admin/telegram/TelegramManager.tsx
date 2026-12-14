'use client';

import React, { useState } from 'react';
import {
  DiscoveredTelegramChat,
  discoverTelegramChatsAction,
  sendTestTelegramAction,
  updateTelegramRecipientsAction,
} from '@/app/actions/telegram-admin';
import {
  TelegramBotInfo,
  TelegramRecipient,
  TelegramSettings,
} from '@/lib/telegramConfig';
import styles from './TelegramManager.module.css';

interface TelegramManagerProps {
  initialSettings: TelegramSettings;
  botInfo: TelegramBotInfo;
  defaultChatId: string;
}

export default function TelegramManager({
  initialSettings,
  botInfo,
  defaultChatId,
}: TelegramManagerProps) {
  const [recipients, setRecipients] = useState<TelegramRecipient[]>(initialSettings.recipients);
  const [isSaving, setIsSaving] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editChatId, setEditChatId] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Add new recipient form state
  const [newLabel, setNewLabel] = useState('');
  const [newChatId, setNewChatId] = useState('');
  const [newNotifyOrders, setNewNotifyOrders] = useState(true);
  const [newNotifySecurity, setNewNotifySecurity] = useState(false);

  // Auto-discover state
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [discoveredChats, setDiscoveredChats] = useState<DiscoveredTelegramChat[] | null>(null);

  // Feedback alerts
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const persistRecipients = async (nextList: TelegramRecipient[], successText: string) => {
    setErrorMsg('');
    setSuccessMsg('');
    setIsSaving(true);
    try {
      const res = await updateTelegramRecipientsAction(nextList);
      if (res.success && res.settings) {
        setRecipients(res.settings.recipients);
        setSuccessMsg(successText);
        return true;
      }
      setErrorMsg(res.error || 'حدث خطأ أثناء حفظ التغييرات.');
      return false;
    } catch {
      setErrorMsg('حدث خطأ في الاتصال بالخادم.');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddRecipient = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = newChatId.trim();
    const cleanLabel = newLabel.trim() || `حساب تليجرام ${recipients.length + 1}`;

    if (!/^-?\d{5,20}$/.test(cleanId)) {
      setErrorMsg('يرجى إدخال رقم Chat ID صحيح (أرقام فقط، ويمكن أن يبدأ بـ - للمجموعات).');
      return;
    }

    if (recipients.some((r) => r.chatId === cleanId)) {
      setErrorMsg(`رقم Chat ID (${cleanId}) مضاف بالفعل في القائمة.`);
      return;
    }

    const added: TelegramRecipient = {
      id: `tg-${Date.now()}`,
      label: cleanLabel,
      chatId: cleanId,
      enabled: true,
      notifyOrders: newNotifyOrders,
      notifySecurity: newNotifySecurity,
      createdAt: new Date().toISOString(),
    };

    const ok = await persistRecipients([...recipients, added], `تمت إضافة "${cleanLabel}" بنجاح.`);
    if (ok) {
      setNewLabel('');
      setNewChatId('');
      setNewNotifyOrders(true);
      setNewNotifySecurity(false);
    }
  };

  const handleToggleField = async (
    id: string,
    field: 'enabled' | 'notifyOrders' | 'notifySecurity'
  ) => {
    const nextList = recipients.map((r) => (r.id === id ? { ...r, [field]: !r[field] } : r));
    await persistRecipients(nextList, 'تم تحديث إعدادات الإشعارات.');
  };

  const startEditing = (r: TelegramRecipient) => {
    setEditingId(r.id);
    setEditLabel(r.label);
    setEditChatId(r.chatId);
    setConfirmDeleteId(null);
    setErrorMsg('');
    setSuccessMsg('');
  };

  const handleSaveEdit = async (id: string) => {
    const cleanId = editChatId.trim();
    const cleanLabel = editLabel.trim();

    if (!cleanLabel) {
      setErrorMsg('يرجى كتابة اسم توضيحي للحساب.');
      return;
    }
    if (!/^-?\d{5,20}$/.test(cleanId)) {
      setErrorMsg('رقم Chat ID غير صالح.');
      return;
    }
    if (recipients.some((r) => r.id !== id && r.chatId === cleanId)) {
      setErrorMsg('رقم Chat ID مستخدم بالفعل في حساب آخر.');
      return;
    }

    const nextList = recipients.map((r) =>
      r.id === id ? { ...r, label: cleanLabel, chatId: cleanId } : r
    );
    const ok = await persistRecipients(nextList, 'تم تعديل بيانات الحساب بنجاح.');
    if (ok) {
      setEditingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    const target = recipients.find((r) => r.id === id);
    const nextList = recipients.filter((r) => r.id !== id);
    const ok = await persistRecipients(
      nextList,
      `تم حذف "${target?.label || 'الحساب'}" من قائمة الإشعارات.`
    );
    if (ok) {
      setConfirmDeleteId(null);
    }
  };

  const handleTest = async (r: TelegramRecipient) => {
    setErrorMsg('');
    setSuccessMsg('');
    setTestingId(r.id);
    try {
      const res = await sendTestTelegramAction(r.chatId, r.label);
      if (res.success) {
        setSuccessMsg(`تم إرسال رسالة تجريبية بنجاح إلى "${r.label}" (${r.chatId}).`);
      } else {
        setErrorMsg(res.error || 'فشل إرسال الرسالة التجريبية.');
      }
    } catch {
      setErrorMsg('تعذر الاتصال بالخادم لإرسال الرسالة التجريبية.');
    } finally {
      setTestingId(null);
    }
  };

  const handleDiscover = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setIsDiscovering(true);
    try {
      const res = await discoverTelegramChatsAction();
      if (res.success) {
        setDiscoveredChats(res.chats);
        if (res.chats.length === 0) {
          setErrorMsg(
            'لم يتم العثور على رسائل جديدة في البوت. افتح البوت من الحساب المطلوب واضغط Start (/start) ثم أعد الضغط على زر الجلب.'
          );
        }
      } else {
        setErrorMsg(res.error || 'تعذر جلب الحسابات من تليجرام.');
      }
    } catch {
      setErrorMsg('تعذر الاتصال بالخادم أثناء البحث.');
    } finally {
      setIsDiscovering(false);
    }
  };

  const handleQuickAddDiscovered = async (chat: DiscoveredTelegramChat) => {
    if (recipients.some((r) => r.chatId === chat.chatId)) {
      setErrorMsg(`الحساب (${chat.chatId}) مضاف بالفعل.`);
      return;
    }
    const added: TelegramRecipient = {
      id: `tg-${Date.now()}`,
      label: chat.title,
      chatId: chat.chatId,
      enabled: true,
      notifyOrders: true,
      notifySecurity: false,
      createdAt: new Date().toISOString(),
    };
    await persistRecipients([...recipients, added], `تمت إضافة "${chat.title}" بنجاح.`);
  };

  const handleRestoreDefault = async () => {
    if (!defaultChatId || !/^-?\d{5,20}$/.test(defaultChatId)) return;
    if (recipients.some((r) => r.chatId === defaultChatId)) return;
    const restored: TelegramRecipient = {
      id: 'default-primary',
      label: 'الحساب الأساسي',
      chatId: defaultChatId,
      enabled: true,
      notifyOrders: true,
      notifySecurity: true,
      createdAt: new Date().toISOString(),
    };
    await persistRecipients([...recipients, restored], 'تمت استعادة الحساب الأساسي.');
  };

  const activeCount = recipients.filter((r) => r.enabled).length;

  return (
    <div className={styles.container}>
      {/* Bot Connection Banner */}
      <div className={styles.botBanner}>
        <div>
          <h2 className={styles.botTitle}>
            حالة البوت: {botInfo.configured ? 'متصل وجاهز للإرسال' : 'غير مضبوط'}
          </h2>
          <p className={styles.botSub}>
            {botInfo.username ? (
              <>
                البوت النشط: <strong>{botInfo.firstName || 'Yuri Glow Bot'}</strong> (
                <span dir="ltr">@{botInfo.username}</span>)
              </>
            ) : (
              'تأكد من ضبط TELEGRAM_BOT_TOKEN في إعدادات السيرفر.'
            )}
          </p>
        </div>

        {botInfo.username && (
          <a
            href={`https://t.me/${botInfo.username}`}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.botLink}
          >
            فتح البوت على تليجرام ↗
          </a>
        )}
      </div>

      {successMsg && <div className={styles.alertSuccess}>{successMsg}</div>}
      {errorMsg && <div className={styles.alertError}>{errorMsg}</div>}

      {/* Registered Recipients */}
      <div className={styles.card}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>الحسابات المستقبلة للإشعارات</h2>
          <span className={styles.badgeCount}>
            المفعّلة: {activeCount} من {recipients.length}
          </span>
        </div>

        {recipients.length === 0 ? (
          <div style={{ padding: '20px 0', color: 'var(--color-text-light)', fontSize: '0.92rem' }}>
            <p style={{ margin: '0 0 12px' }}>
              لا توجد حسابات تليجرام مضافة حالياً. أضف حساباً جديداً أدناه لاستقبال الإشعارات.
            </p>
            {defaultChatId && (
              <button
                type="button"
                className={styles.btnOutline}
                onClick={handleRestoreDefault}
                disabled={isSaving}
              >
                استعادة الحساب الافتراضي ({defaultChatId})
              </button>
            )}
          </div>
        ) : (
          <div className={styles.recipientList}>
            {recipients.map((r) => {
              const isEditing = editingId === r.id;
              const isTesting = testingId === r.id;
              const isConfirmDelete = confirmDeleteId === r.id;

              return (
                <div
                  key={r.id}
                  className={`${styles.recipientRow} ${!r.enabled ? styles.recipientRowDisabled : ''}`}
                >
                  {isEditing ? (
                    <div>
                      <div className={styles.formGrid}>
                        <div className={styles.field}>
                          <label className={styles.fieldLabel}>الاسم التوضيحي</label>
                          <input
                            type="text"
                            className={styles.input}
                            value={editLabel}
                            onChange={(e) => setEditLabel(e.target.value)}
                            maxLength={60}
                          />
                        </div>
                        <div className={styles.field}>
                          <label className={styles.fieldLabel}>Chat ID</label>
                          <input
                            type="text"
                            dir="ltr"
                            className={styles.input}
                            value={editChatId}
                            onChange={(e) => setEditChatId(e.target.value)}
                          />
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className={styles.btnPrimary}
                          onClick={() => handleSaveEdit(r.id)}
                          disabled={isSaving}
                        >
                          {isSaving ? 'جاري الحفظ...' : 'حفظ التعديل'}
                        </button>
                        <button
                          type="button"
                          className={styles.btnOutline}
                          onClick={() => setEditingId(null)}
                          disabled={isSaving}
                        >
                          إلغاء
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className={styles.recipientTop}>
                        <div className={styles.recipientIdentity}>
                          <span className={styles.recipientLabel}>{r.label}</span>
                          <span className={styles.chatIdCode}>Chat ID: {r.chatId}</span>
                        </div>

                        <div className={styles.recipientControls}>
                          <label className={styles.checkLabel}>
                            <input
                              type="checkbox"
                              checked={r.enabled}
                              onChange={() => handleToggleField(r.id, 'enabled')}
                              disabled={isSaving}
                            />
                            <span>تفعيل الحساب</span>
                          </label>

                          <label className={styles.checkLabel}>
                            <input
                              type="checkbox"
                              checked={r.notifyOrders}
                              onChange={() => handleToggleField(r.id, 'notifyOrders')}
                              disabled={isSaving}
                            />
                            <span>📦 إشعارات الطلبات</span>
                          </label>

                          <label className={styles.checkLabel}>
                            <input
                              type="checkbox"
                              checked={r.notifySecurity}
                              onChange={() => handleToggleField(r.id, 'notifySecurity')}
                              disabled={isSaving}
                            />
                            <span>🔐 تنبيهات الأمان و OTP</span>
                          </label>
                        </div>
                      </div>

                      <div className={styles.actionsRow}>
                        <button
                          type="button"
                          className={styles.btnOutline}
                          onClick={() => handleTest(r)}
                          disabled={isTesting || isSaving}
                        >
                          {isTesting ? 'جاري الإرسال...' : '📤 إرسال رسالة تجريبية'}
                        </button>

                        <button
                          type="button"
                          className={styles.btnOutline}
                          onClick={() => startEditing(r)}
                          disabled={isSaving}
                        >
                          ✏️ تعديل
                        </button>

                        {isConfirmDelete ? (
                          <>
                            <button
                              type="button"
                              className={styles.btnDanger}
                              onClick={() => handleDelete(r.id)}
                              disabled={isSaving}
                            >
                              تأكيد الحذف
                            </button>
                            <button
                              type="button"
                              className={styles.btnOutline}
                              onClick={() => setConfirmDeleteId(null)}
                              disabled={isSaving}
                            >
                              تراجع
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className={styles.btnDanger}
                            onClick={() => setConfirmDeleteId(r.id)}
                            disabled={isSaving}
                          >
                            🗑️ حذف
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add New Recipient + Auto Discover */}
      <div className={styles.card}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>إضافة حساب تليجرام جديد</h2>
          <button
            type="button"
            className={styles.btnOutline}
            onClick={handleDiscover}
            disabled={isDiscovering || isSaving}
          >
            {isDiscovering ? 'جاري البحث في البوت...' : '🔍 جلب Chat ID لمن راسل البوت مؤخراً'}
          </button>
        </div>

        {discoveredChats && discoveredChats.length > 0 && (
          <div style={{ marginBottom: '18px' }}>
            <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--color-primary-dark)' }}>
              الحسابات والمجموعات المكتشفة من رسائل البوت الأخيرة:
            </div>
            <div className={styles.discoverList}>
              {discoveredChats.map((chat) => {
                const alreadyAdded = recipients.some((r) => r.chatId === chat.chatId);
                const typeText =
                  chat.type === 'private'
                    ? 'حساب شخصي'
                    : chat.type === 'channel'
                      ? 'قناة'
                      : 'مجموعة';

                return (
                  <div key={chat.chatId} className={styles.discoverItem}>
                    <div>
                      <strong>{chat.title}</strong>{' '}
                      {chat.username && (
                        <span dir="ltr" style={{ color: 'var(--color-text-light)', fontSize: '0.84rem' }}>
                          (@{chat.username})
                        </span>
                      )}
                      <div style={{ fontSize: '0.8rem', color: 'var(--color-text-light)' }}>
                        النوع: {typeText} • <span dir="ltr">ID: {chat.chatId}</span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        className={styles.btnOutline}
                        onClick={() => {
                          setNewChatId(chat.chatId);
                          if (!newLabel.trim()) setNewLabel(chat.title);
                        }}
                      >
                        تعبئة بالحقل
                      </button>
                      <button
                        type="button"
                        className={styles.btnPrimary}
                        onClick={() => handleQuickAddDiscovered(chat)}
                        disabled={alreadyAdded || isSaving}
                      >
                        {alreadyAdded ? 'مضاف بالفعل' : '➕ إضافة مباشرة'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <form onSubmit={handleAddRecipient}>
          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label htmlFor="tg-new-label" className={styles.fieldLabel}>
                الاسم التوضيحي للحساب
              </label>
              <input
                id="tg-new-label"
                type="text"
                className={styles.input}
                placeholder="مثال: حساب الإدارة الثاني أو جروب الطلبات"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                maxLength={60}
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="tg-new-chatid" className={styles.fieldLabel}>
                Chat ID
              </label>
              <input
                id="tg-new-chatid"
                type="text"
                dir="ltr"
                required
                className={styles.input}
                placeholder="مثال: 1023274394 أو -1001234567890"
                value={newChatId}
                onChange={(e) => setNewChatId(e.target.value)}
              />
            </div>
          </div>

          <div className={styles.recipientControls} style={{ marginBottom: '14px' }}>
            <label className={styles.checkLabel}>
              <input
                type="checkbox"
                checked={newNotifyOrders}
                onChange={(e) => setNewNotifyOrders(e.target.checked)}
              />
              <span>استقبال إشعارات الطلبات الجديدة 📦</span>
            </label>

            <label className={styles.checkLabel}>
              <input
                type="checkbox"
                checked={newNotifySecurity}
                onChange={(e) => setNewNotifySecurity(e.target.checked)}
              />
              <span>استقبال تنبيهات الأمان وأكواد OTP 🔐</span>
            </label>
          </div>

          <button type="submit" className={styles.btnPrimary} disabled={isSaving}>
            {isSaving ? 'جاري الحفظ...' : '➕ إضافة الحساب'}
          </button>
        </form>
      </div>

      {/* How to get Chat ID guide */}
      <div className={styles.card}>
        <h2 className={styles.sectionTitle}>📖 كيف تحصل على الـ Chat ID؟</h2>
        <ol className={styles.guideList}>
          <li>
            <strong>الطريقة الأسهل (تلقائياً من هنا):</strong> افتح البوت من الحساب الجديد على تليجرام
            {botInfo.username ? (
              <>
                {' '}
                (<span dir="ltr">@{botInfo.username}</span>)
              </>
            ) : null}{' '}
            واضغط <strong>Start</strong> أو أرسل أي رسالة، ثم اضغط زر{' '}
            <strong>&quot;جلب Chat ID لمن راسل البوت مؤخراً&quot;</strong> بالأعلى ليظهر لك الحساب وتضيفه بضغطة واحدة.
          </li>
          <li>
            <strong>الطريقة اليدوية لحساب شخصي:</strong> ابحث في تليجرام عن بوت{' '}
            <code dir="ltr">@userinfobot</code> أو <code dir="ltr">@myidbot</code> واضغط Start،
            وسيرسل لك رقم <code dir="ltr">Id</code> الخاص بحسابك.
            <br />
            <span style={{ fontSize: '0.84rem', color: '#b45309' }}>
              ⚠️ تنبيه مهم: حتى لو حصلت على الرقم من بوت آخر، يجب أن تفتح بوت متجرك وتضغط{' '}
              <strong>Start</strong> مرة واحدة من نفس الحساب حتى يسمح تليجرام للبوت بإرسال الإشعارات إليه.
            </span>
          </li>
          <li>
            <strong>لإضافة جروب (مجموعة) تليجرام:</strong> أنشئ مجموعة على تليجرام، أضف البوت إليها
            كعضو، أرسل أي رسالة داخل المجموعة، ثم اضغط زر الجلب التلقائي بالأعلى (سيظهر رقم الجروب
            بإشارة سالب مثل <code dir="ltr">-100...</code>).
          </li>
        </ol>
      </div>
    </div>
  );
}
