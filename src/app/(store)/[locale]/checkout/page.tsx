"use client";

import { useState, useEffect, useRef, Suspense } from 'react';
import { useCart } from '@/context/CartContext';
import { useLanguage } from '@/context/LanguageContext';
import { localizeStorePath } from '@/lib/locale';
import { governorates, governorateMap } from '@/data/governorates';
import { getLocalizedProduct } from '@/data/products';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { formatPrice } from '@/utils/format';
import { escapeTelegramHtml, formatTelegramOrderItems } from '@/utils/telegramFormat';
import { getEgyptianPhoneErrorMessage, validateEgyptianPhone } from '@/utils/phone';
import { sendTelegramOrder } from '@/app/actions/telegram';
import { validateCoupon } from '@/app/actions/coupons';
import { trackMetric } from '@/app/actions/track';
import { createOrder, getCartStockSnapshot } from '@/app/actions/orders';
import { sendGAEvent } from '@next/third-parties/google';
import { getShippingSettings, getPaymentSettings } from '@/app/actions/settings';
import { calculateCheckoutPricing } from '@/lib/checkoutPricing';
import {
  defaultShippingSettings,
  defaultPaymentSettings,
  ShippingSettings,
  PaymentSettings,
} from '@/data/storeSettingsDefaults';
import styles from './page.module.css';

function CopyButton({ text, color, copyLabel, copiedLabel }: { text: string, color: string, copyLabel: string, copiedLabel: string }) {
  const [copied, setCopied] = useState(false);
  
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  
  return (
    <button 
      type="button" 
      onClick={handleCopy} 
      style={{ 
        background: 'none', 
        border: `1px solid ${color}`, 
        borderRadius: '4px', 
        padding: '2px 6px', 
        fontSize: '0.75rem', 
        marginInlineStart: '8px', 
        cursor: 'pointer', 
        color: color,
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px'
      }}
      title={copyLabel}
    >
      {copied ? `✅ ${copiedLabel}` : `📋 ${copyLabel}`}
    </button>
  );
}

function CheckoutContent() {
  const {
    cart,
    isCartLoaded,
    expressItem,
    updateExpressQuantity,
    clearExpressCheckout,
    totalPrice,
    clearCart,
    syncCartProducts,
  } = useCart();
  const { t, locale, isRTL } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isExpressMode = searchParams.get('mode') === 'express';

  const activeItems = isExpressMode ? (expressItem ? [expressItem] : []) : cart;
  const activeTotalPrice = isExpressMode
    ? expressItem
      ? expressItem.product.price * expressItem.quantity
      : 0
    : totalPrice;
  
  const [shippingSettings, setShippingSettings] = useState<ShippingSettings>(defaultShippingSettings);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(defaultPaymentSettings);

  const [selectedGov, setSelectedGov] = useState(governorates[0].name);
  const [shippingCost, setShippingCost] = useState(governorates[0].shippingCost);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{code: string, discount: number} | null>(null);
  const [couponError, setCouponError] = useState('');
  const [isCheckingCoupon, setIsCheckingCoupon] = useState(false);
  
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    address: '',
    notes: '',
    paymentMethod: 'wallet',
    walletReference: ''
  });
  const [paymentReceipt, setPaymentReceipt] = useState<File | null>(null);
  const [phoneTouched, setPhoneTouched] = useState(false);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const hasTrackedRef = useRef(false);

  const phoneValidation = validateEgyptianPhone(formData.phone);
  const isNonEgyptianCode = phoneValidation.status === 'non_egyptian_code';
  const showInlinePhoneAlert =
    isNonEgyptianCode ||
    phoneValidation.status === 'invalid_egyptian_format' ||
    (phoneTouched && phoneValidation.status === 'incomplete');

  // Load dynamic shipping and payment settings from DB
  useEffect(() => {
    let isMounted = true;
    async function fetchStoreSettings() {
      try {
        const [shipRes, payRes] = await Promise.all([
          getShippingSettings(),
          getPaymentSettings(),
        ]);
        if (!isMounted) return;

        if (shipRes.success && shipRes.data) {
          setShippingSettings(shipRes.data);
          const activeGovs = shipRes.data.governorates.filter(g => g.is_active !== false);
          if (activeGovs.length > 0) {
            setSelectedGov(prev => {
              const matched = activeGovs.find(g => g.name === prev) || activeGovs[0];
              setShippingCost(matched.shippingCost);
              return matched.name;
            });
          }
        }

        if (payRes.success && payRes.data) {
          setPaymentSettings(payRes.data);
          setFormData(prev => {
            let method = prev.paymentMethod;
            if (method === 'cod' && !payRes.data.cod_enabled && payRes.data.wallet_enabled) {
              method = 'wallet';
            } else if (method === 'wallet' && !payRes.data.wallet_enabled && payRes.data.cod_enabled) {
              method = 'cod';
            }
            return { ...prev, paymentMethod: method };
          });
        }
      } catch (err) {
        console.error('Failed to load store settings:', err);
      }
    }
    fetchStoreSettings();
    return () => {
      isMounted = false;
    };
  }, []);

  const activeProductIdsKey = activeItems.map(item => item.product.id).sort((a, b) => a - b).join(',');

  // Sync live product stock & prices when checkout loads
  useEffect(() => {
    if (!activeProductIdsKey) return;
    let isMounted = true;
    const ids = activeProductIdsKey.split(',').map(Number);

    getCartStockSnapshot(ids)
      .then((res) => {
        if (isMounted && res.success && res.products.length > 0) {
          syncCartProducts(res.products);
        }
      })
      .catch((err) => console.error('Failed to sync checkout stock:', err));

    return () => {
      isMounted = false;
    };
  }, [activeProductIdsKey, syncCartProducts]);

  // Redirect if active checkout items are empty after storage hydration
  useEffect(() => {
    if (!isCartLoaded) return;

    if (activeItems.length === 0 && !isSubmitted) {
      if (isExpressMode && cart.length === 0) {
        router.push(localizeStorePath(locale, '/products'));
      } else {
        router.push(localizeStorePath(locale, '/cart'));
      }
    } else if (activeItems.length > 0 && !isSubmitted) {
      if (!hasTrackedRef.current) {
        hasTrackedRef.current = true;
        // Track Initiate Checkout in database
        trackMetric(3).catch(console.error);

        // Fire GA event for begin checkout
        sendGAEvent('event', 'begin_checkout', {
          currency: 'EGP',
          value: activeTotalPrice,
          items: activeItems.map(item => ({
            item_id: item.product.id,
            item_name: item.product.name,
            price: item.product.price,
            quantity: item.quantity
          }))
        });

        // Fire Meta Pixel event for begin checkout
        import('@/utils/fpixel').then(({ trackEvent }) => {
          trackEvent('InitiateCheckout', {
            content_ids: activeItems.map(item => item.product.id),
            content_type: 'product',
            value: activeTotalPrice,
            currency: 'EGP',
          });
        });

        // Fire TikTok Pixel event for begin checkout
        import('@/utils/ttpixel').then(({ trackTikTokEvent }) => {
          trackTikTokEvent('InitiateCheckout', {
            contents: activeItems.map(item => ({
              content_id: String(item.product.id),
              content_name: item.product.name,
              quantity: item.quantity,
              price: item.product.price,
            })),
            content_type: 'product',
            value: activeTotalPrice,
            currency: 'EGP',
          });
        });
      }
    }
  }, [isCartLoaded, activeItems, isExpressMode, cart.length, isSubmitted, router, activeTotalPrice, locale]);

  const activeGovs = shippingSettings.governorates.filter(g => g.is_active !== false);

  const handleGovChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const govName = e.target.value;
    setSelectedGov(govName);
    const gov = activeGovs.find(g => g.name === govName);
    if (gov) {
      setShippingCost(gov.shippingCost);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const initialPricing = calculateCheckoutPricing({
    items: activeItems.map((item) => ({
      unitPrice: item.product.price,
      quantity: item.quantity,
      isBundle: Boolean(item.product.is_bundle),
      bundleFreeShipping: Boolean(item.product.bundle_free_shipping),
    })),
    couponDiscountPercent: null,
    baseShippingCost: shippingCost,
    shippingSettings,
    paymentSettings,
  });
  const hasOnlyBundlesInCart = initialPricing.hasOnlyBundles;

  useEffect(() => {
    if (hasOnlyBundlesInCart && appliedCoupon) {
      setAppliedCoupon(null);
    }
  }, [hasOnlyBundlesInCart, appliedCoupon]);

  const handleApplyCoupon = async () => {
    setCouponError('');
    if (hasOnlyBundlesInCart) {
      setCouponError(
        locale === 'en'
          ? 'Coupon codes cannot be applied to bundles and routines.'
          : 'أكواد الخصم غير متاحة على مجموعات العناية والروتين لأنها مخفضة بالفعل.'
      );
      setAppliedCoupon(null);
      return;
    }
    if (!couponCode.trim()) return;
    
    setIsCheckingCoupon(true);
    const result = await validateCoupon(couponCode);
    setIsCheckingCoupon(false);
    
    if (result.error) {
      setCouponError(result.error);
      setAppliedCoupon(null);
    } else {
      setAppliedCoupon({ code: result.code!, discount: result.discount! });
      setCouponCode('');
    }
  };

  const pricing = calculateCheckoutPricing({
    items: activeItems.map((item) => ({
      unitPrice: item.product.price,
      quantity: item.quantity,
      isBundle: Boolean(item.product.is_bundle),
      bundleFreeShipping: Boolean(item.product.bundle_free_shipping),
    })),
    couponDiscountPercent: appliedCoupon?.discount,
    baseShippingCost: shippingCost,
    shippingSettings,
    paymentSettings,
  });

  const {
    nonBundleSubtotal,
    hasBundles: hasBundlesInCart,
    subtotal,
    qualifiesForBundleFreeShipping,
    qualifiesForThresholdFreeShipping,
    isFreeShippingQualified,
    actualShippingCost,
    finalTotal,
    depositAmount,
  } = pricing;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate Egyptian phone number
    if (phoneValidation.status !== 'valid' || !phoneValidation.normalizedLocal) {
      setPhoneTouched(true);
      setErrorMsg(getEgyptianPhoneErrorMessage(phoneValidation.status, locale));
      phoneInputRef.current?.focus();
      phoneInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const normalizedPhone = phoneValidation.normalizedLocal;

    // Validate electronic wallet payment
    if (formData.paymentMethod === 'wallet') {
      if (!formData.walletReference.trim()) {
        setErrorMsg(locale === 'en' ? 'Please provide the sender phone number or transaction ID.' : 'يرجى كتابة رقم الهاتف المحول منه أو رقم العملية لتأكيد الدفع.');
        return;
      }
      if (paymentSettings.require_receipt_upload && !paymentReceipt) {
        setErrorMsg(locale === 'en' ? 'Please attach the transfer screenshot to confirm your order.' : 'يرجى إرفاق سكرين شوت التحويل لتأكيد الطلب.');
        return;
      }
    }

    // Validate COD advance deposit
    if (formData.paymentMethod === 'cod' && depositAmount > 0) {
      if (!formData.walletReference.trim()) {
        setErrorMsg(locale === 'en' ? 'Please provide the sender phone number to confirm deposit payment.' : 'يرجى كتابة رقم الهاتف المحول منه لتأكيد دفع العربون.');
        return;
      }
      if (paymentSettings.require_receipt_upload && !paymentReceipt) {
        setErrorMsg(locale === 'en' ? 'Please attach the deposit transfer screenshot to confirm your order.' : 'يرجى إرفاق سكرين شوت تحويل العربون لتأكيد الطلب.');
        return;
      }
    }

    // Validate receipt file size (max 10MB)
    if (paymentReceipt && paymentReceipt.size > 10 * 1024 * 1024) {
      setErrorMsg(locale === 'en' ? 'The attached image is too large (over 10MB). Please choose a smaller image.' : 'حجم الصورة المرفقة كبير جداً (أكبر من 10 ميجابايت). يرجى اختيار صورة أصغر أو ضغطها.');
      return;
    }
    
    setIsSubmitting(true);
    setErrorMsg('');

    // 1. Create order atomically on server and deduct product stock
    const orderResult = await createOrder({
      customerName: formData.name,
      phone: normalizedPhone,
      governorate: selectedGov,
      address: formData.address,
      notes: formData.notes,
      paymentMethod: formData.paymentMethod === 'cod' ? 'cod' : 'wallet',
      walletReference: formData.walletReference,
      hasReceipt: Boolean(paymentReceipt),
      couponCode: appliedCoupon ? appliedCoupon.code : null,
      locale,
      items: activeItems.map(item => ({
        productId: item.product.id,
        quantity: item.quantity,
      })),
    });

    if (!orderResult.success || !orderResult.orderId) {
      if (orderResult.stockUpdates && orderResult.stockUpdates.length > 0) {
        syncCartProducts(orderResult.stockUpdates);
      }
      setErrorMsg(
        orderResult.error ||
          (locale === 'en'
            ? 'An error occurred while placing the order.'
            : 'حدث خطأ أثناء تسجيل الطلب.')
      );
      setIsSubmitting(false);
      return;
    }

    const orderId = orderResult.orderId;
    const orderFinalTotal = orderResult.totalAmount ?? finalTotal;
    const orderShippingCost = orderResult.shippingCost ?? actualShippingCost;
    const orderDepositAmount = orderResult.depositAmount ?? depositAmount;
    const orderCoupon = orderResult.appliedCoupon ?? appliedCoupon;
    const orderItemsList = orderResult.orderedItems ?? activeItems.map(item => ({
      productId: item.product.id,
      name: item.product.name,
      name_en: item.product.name_en ?? null,
      quantity: item.quantity,
      price: item.product.price,
    }));

    // 2. Send Telegram Notification
    try {
      const orderItemsText = formatTelegramOrderItems(orderItemsList);
      let paymentText = '';
      if (formData.paymentMethod === 'wallet') {
        paymentText = `${escapeTelegramHtml(orderResult.walletTitle || paymentSettings.wallet_title)}\n🔢 <b>الرقم المحول منه:</b> ${escapeTelegramHtml(formData.walletReference)}`;
      } else {
        paymentText = `${escapeTelegramHtml(orderResult.codTitle || paymentSettings.cod_title)}\n${orderDepositAmount > 0 ? `(تم دفع مبلغ ${orderDepositAmount} مقدماً من: ${escapeTelegramHtml(formData.walletReference || 'لم يحدد')})` : '(بدون عربون)'}`;
      }

      const couponNoteSuffix = hasBundlesInCart && nonBundleSubtotal > 0 ? ' - على المنتجات الفردية فقط' : '';
      const shortOrderId = orderId.split('-')[0].toUpperCase();
      const message = `
📦 <b>طلب جديد!</b> (Yuri Glow)
🆔 <b>كود الطلب:</b> #${shortOrderId}

👤 <b>الاسم:</b> ${escapeTelegramHtml(formData.name)}
📱 <b>الهاتف:</b> ${escapeTelegramHtml(normalizedPhone)}
📍 <b>المحافظة:</b> ${escapeTelegramHtml(selectedGov)} (${escapeTelegramHtml(governorateMap[selectedGov] || selectedGov)})
🏠 <b>العنوان:</b> ${escapeTelegramHtml(formData.address)}
📝 <b>ملاحظات:</b> ${escapeTelegramHtml(formData.notes || 'لا يوجد')}
💳 <b>طريقة الدفع:</b> ${paymentText}
🎟️ <b>كود الخصم:</b> ${orderCoupon ? `${escapeTelegramHtml(orderCoupon.code)} (${orderCoupon.discount}%${couponNoteSuffix})` : 'لا يوجد'}

🛍️ <b>المنتجات:</b>
${orderItemsText}

🚚 <b>الشحن:</b> ${orderShippingCost === 0 ? 'مجاني 🎁' : formatPrice(orderShippingCost, 'ar')}
💰 <b>الإجمالي:</b> ${formatPrice(orderFinalTotal, 'ar')} (بما في ذلك الشحن)
      `;
      
      const tgFormData = new FormData();
      tgFormData.append('message', message);
      if (paymentReceipt) {
        tgFormData.append('photo', paymentReceipt);
      }
      await sendTelegramOrder(tgFormData);
    } catch (e) {
      console.error("Failed to send telegram notification", e);
    }
    
    // Facebook Pixel Purchase Event
    import('@/utils/fpixel').then(({ trackEvent }) => {
      trackEvent('Purchase', {
        value: orderFinalTotal,
        currency: 'EGP',
        content_ids: orderItemsList.map(item => item.productId),
        content_type: 'product',
      });
    });

    // TikTok Pixel CompletePayment & PlaceAnOrder Event
    import('@/utils/ttpixel').then(({ trackTikTokEvent }) => {
      const tiktokPayload = {
        contents: orderItemsList.map(item => ({
          content_id: String(item.productId),
          content_name: item.name,
          quantity: item.quantity,
          price: item.price,
          content_type: 'product',
        })),
        value: orderFinalTotal,
        currency: 'EGP',
      };
      trackTikTokEvent('CompletePayment', tiktokPayload);
      trackTikTokEvent('PlaceAnOrder', tiktokPayload);
    });

    // Google Analytics Purchase Event
    sendGAEvent('event', 'purchase', {
      transaction_id: orderId,
      currency: 'EGP',
      value: orderFinalTotal,
      shipping: orderShippingCost,
      coupon: orderCoupon ? orderCoupon.code : undefined,
      items: orderItemsList.map(item => ({
        item_id: item.productId,
        item_name: item.name,
        price: item.price,
        quantity: item.quantity
      }))
    });
    
    setIsSubmitted(true);

    if (isExpressMode) {
      clearExpressCheckout();
    } else {
      clearCart();
    }
    router.push(localizeStorePath(locale, `/checkout/success?orderId=${orderId}`));
  };

  if (!isCartLoaded || activeItems.length === 0) return null;

  return (
    <div className="container" style={{ padding: 'var(--spacing-3xl) var(--spacing-md)' }}>
      <h1 className={styles.pageTitle}>{t('checkout.title')}</h1>
      
      <form onSubmit={handleSubmit} className={styles.checkoutLayout}>
        <div className={styles.formSection}>
          <h2 style={{ marginBottom: 'var(--spacing-md)' }}>{t('checkout.shippingData')}</h2>
          
          <div className={styles.formGroup}>
            <label htmlFor="name">{t('checkout.fullName')}</label>
            <input type="text" id="name" name="name" required value={formData.name} onChange={handleInputChange} />
          </div>
          
          <div className={styles.formGroup}>
            <label htmlFor="phone">{t('checkout.phone')}</label>
            <input 
              ref={phoneInputRef}
              type="tel" 
              id="phone" 
              name="phone" 
              required 
              placeholder={t('checkout.phonePlaceholder')}
              title={t('checkout.phoneNotice')} 
              value={formData.phone} 
              onChange={(e) => {
                handleInputChange(e);
                if (errorMsg) setErrorMsg('');
              }}
              onBlur={() => setPhoneTouched(true)}
              aria-invalid={showInlinePhoneAlert}
              aria-describedby={showInlinePhoneAlert ? 'phone-validation-alert' : undefined}
              dir="ltr" 
              style={{
                textAlign: isRTL ? 'right' : 'left',
                borderColor: showInlinePhoneAlert ? '#c62828' : undefined,
              }} 
            />
            {showInlinePhoneAlert && (
              <div
                id="phone-validation-alert"
                role="alert"
                style={{
                  marginTop: '8px',
                  padding: '10px 12px',
                  borderRadius: '6px',
                  backgroundColor: '#ffebee',
                  color: '#c62828',
                  border: '1px solid #ef9a9a',
                  fontSize: '0.88rem',
                  lineHeight: 1.6,
                  fontWeight: isNonEgyptianCode ? 600 : 500,
                }}
              >
                {isNonEgyptianCode
                  ? `⚠️ ${t('checkout.phoneNonEgyptianError')}`
                  : t('checkout.phoneInvalidEgyptianError')}
              </div>
            )}
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="governorate">{t('checkout.governorate')}</label>
            <select id="governorate" name="governorate" value={selectedGov} onChange={handleGovChange} required>
              {activeGovs.map(gov => {
                const govDisplayName = locale === 'en' ? (governorateMap[gov.name] || gov.name) : gov.name;
                return (
                  <option key={gov.name} value={gov.name}>
                    {govDisplayName} ({t('checkout.shippingLabel')} {formatPrice(gov.shippingCost, locale)})
                  </option>
                );
              })}
            </select>
          </div>
          
          <div className={styles.formGroup}>
            <label htmlFor="address">{t('checkout.address')}</label>
            <textarea id="address" name="address" required rows={3} value={formData.address} onChange={handleInputChange}></textarea>
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="notes">{t('checkout.notes')}</label>
            <textarea id="notes" name="notes" rows={2} placeholder={t('checkout.notesPlaceholder')} value={formData.notes} onChange={handleInputChange}></textarea>
          </div>
        </div>

        <div className={styles.summarySection}>
          <h2 style={{ marginBottom: 'var(--spacing-md)' }}>{t('checkout.orderSummary')}</h2>

          {isExpressMode && (
            <div
              style={{
                backgroundColor: '#fbf7ea',
                border: '1px solid rgba(168, 143, 72, 0.45)',
                borderRadius: '8px',
                padding: '10px 12px',
                marginBottom: '12px',
                fontSize: '0.86rem',
                color: '#5c4b1c',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              <span>{t('checkout.expressModeNotice')}</span>
              {cart.length > 0 && (
                <Link
                  href={localizeStorePath(locale, '/checkout')}
                  style={{ color: 'var(--color-primary-dark)', fontWeight: 700, textDecoration: 'underline', alignSelf: 'flex-start' }}
                >
                  {t('checkout.switchToFullCart')} ({cart.reduce((s, i) => s + i.quantity, 0)})
                </Link>
              )}
            </div>
          )}
          
          <div className={styles.summaryItems}>
            {activeItems.map((item, index) => {
              const product = getLocalizedProduct(item.product, locale);
              const stock = item.product.stock_quantity;
              const maxStock = stock ?? 99;
              const isUnavailable = item.product.is_available === false;
              const isOut = stock !== undefined && stock !== null && stock <= 0;
              const isOver = stock !== undefined && stock !== null && stock > 0 && item.quantity > stock;
              return (
                <div key={index} className={styles.summaryItem} style={{ flexDirection: 'column', alignItems: 'stretch', gap: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <span className={styles.summaryItemName}>
                      {product.name} (x{item.quantity})
                      {item.product.is_bundle ? (
                        <span style={{ fontSize: '0.75rem', color: 'var(--color-primary-dark)', marginInlineStart: '6px', fontWeight: 600 }}>
                          {locale === 'en' ? '[Bundle]' : '[مجموعة]'}
                        </span>
                      ) : null}
                    </span>
                    <span>{formatPrice(product.price * item.quantity, locale)}</span>
                  </div>
                  {isExpressMode && !isOut && !isUnavailable && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem' }}>
                      <span style={{ color: 'var(--color-text-light)' }}>{locale === 'en' ? 'Quantity:' : 'الكمية:'}</span>
                      <button
                        type="button"
                        onClick={() => updateExpressQuantity(Math.max(1, item.quantity - 1))}
                        disabled={item.quantity <= 1}
                        style={{
                          width: '26px',
                          height: '26px',
                          border: '1px solid var(--color-border)',
                          borderRadius: '4px',
                          background: 'white',
                          cursor: item.quantity <= 1 ? 'not-allowed' : 'pointer',
                          fontWeight: 700,
                        }}
                      >
                        -
                      </button>
                      <strong>{item.quantity}</strong>
                      <button
                        type="button"
                        onClick={() => updateExpressQuantity(Math.min(maxStock, item.quantity + 1))}
                        disabled={item.quantity >= maxStock}
                        style={{
                          width: '26px',
                          height: '26px',
                          border: '1px solid var(--color-border)',
                          borderRadius: '4px',
                          background: 'white',
                          cursor: item.quantity >= maxStock ? 'not-allowed' : 'pointer',
                          fontWeight: 700,
                        }}
                      >
                        +
                      </button>
                    </div>
                  )}
                  {(isUnavailable || isOut || isOver) && (
                    <div style={{ color: '#c62828', fontSize: '0.82rem', fontWeight: 600 }}>
                      {isUnavailable
                        ? (locale === 'en' ? 'Currently unavailable' : 'غير متاح حالياً')
                        : isOut
                          ? (locale === 'en' ? 'Out of stock' : 'نفد من المخزون')
                          : (locale === 'en' ? `Only ${stock} left in stock` : `المتبقي في المخزون: ${stock} فقط`)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {activeItems.some((item) => item.product.is_available === false || (item.product.stock_quantity !== undefined && item.product.stock_quantity !== null && (item.product.stock_quantity <= 0 || item.quantity > item.product.stock_quantity))) && (
            <div style={{ backgroundColor: '#ffebee', color: '#c62828', padding: '10px 12px', borderRadius: '6px', marginTop: '10px', fontSize: '0.88rem', fontWeight: 600 }}>
              {locale === 'en'
                ? 'Some items in your order are unavailable or exceed available stock. '
                : 'بعض العناصر في طلبك غير متاحة أو تتجاوز الكمية المتوفرة. '}
              <Link href={isExpressMode ? '/products' : '/cart'} style={{ color: '#8e0000', textDecoration: 'underline' }}>
                {isExpressMode
                  ? (locale === 'en' ? 'Browse Products' : 'تصفح المنتجات')
                  : (locale === 'en' ? 'Update Cart' : 'تعديل السلة')}
              </Link>
            </div>
          )}
          
          <hr className={styles.divider} />
          
          <div style={{ marginBottom: 'var(--spacing-md)' }}>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.9rem', fontWeight: 'bold' }}>
              {t('checkout.haveCoupon')}
            </label>
            {hasOnlyBundlesInCart ? (
              <div style={{ backgroundColor: '#fff8e1', color: '#8a6d1a', border: '1px solid #ffe082', padding: '10px 12px', borderRadius: '6px', fontSize: '0.86rem', lineHeight: 1.5 }}>
                {locale === 'en'
                  ? 'Coupon codes cannot be used on bundles and routines, as they already include an extra bundle discount.'
                  : 'أكواد الخصم غير متاحة على مجموعات العناية والروتين لأنها تشمل بالفعل خصماً إضافياً عن أسعار القطع منفردة.'}
              </div>
            ) : !appliedCoupon ? (
              <div style={{ display: 'flex', gap: '8px' }}>
                <input 
                  type="text" 
                  value={couponCode} 
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder={t('checkout.enterCoupon')}
                  style={{ flex: '1', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
                  dir="ltr"
                />
                <button 
                  type="button" 
                  onClick={handleApplyCoupon}
                  disabled={isCheckingCoupon || !couponCode.trim()}
                  style={{ 
                    backgroundColor: 'var(--color-primary-dark)', 
                    color: 'white', 
                    border: 'none', 
                    padding: '0 16px', 
                    borderRadius: '4px', 
                    cursor: (isCheckingCoupon || !couponCode.trim()) ? 'not-allowed' : 'pointer',
                    fontWeight: 'bold',
                    opacity: (isCheckingCoupon || !couponCode.trim()) ? 0.7 : 1
                  }}
                >
                  {isCheckingCoupon ? '...' : t('common.apply')}
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#e8f8f5', padding: '10px', borderRadius: '4px', color: '#27ae60' }}>
                <div>
                  <strong>{t('checkout.couponActive')}</strong> ({appliedCoupon.code})
                </div>
                <button 
                  type="button" 
                  onClick={() => setAppliedCoupon(null)}
                  style={{ background: 'none', border: 'none', color: '#e74c3c', cursor: 'pointer', fontWeight: 'bold' }}
                >
                  {t('common.cancel')}
                </button>
              </div>
            )}
            {!hasOnlyBundlesInCart && hasBundlesInCart && (
              <div style={{ fontSize: '0.8rem', color: '#8a6d1a', marginTop: '6px' }}>
                {locale === 'en'
                  ? `Note: Coupon discounts apply only to regular items (${formatPrice(nonBundleSubtotal, locale)}) and exclude bundles.`
                  : `ملاحظة: كود الخصم يُطبق على المنتجات الفردية فقط (${formatPrice(nonBundleSubtotal, locale)}) ولا يشمل مجموعات العناية.`}
              </div>
            )}
            {couponError && <div style={{ color: '#e74c3c', fontSize: '0.8rem', marginTop: '4px' }}>{couponError}</div>}
          </div>

          <hr className={styles.divider} />
          
          <div className={styles.summaryRow}>
            <span>{t('checkout.subtotal')}</span>
            <span style={{ textDecoration: appliedCoupon ? 'line-through' : 'none', color: appliedCoupon ? '#999' : 'inherit' }}>
              {formatPrice(activeTotalPrice, locale)}
            </span>
          </div>
          
          {appliedCoupon && (
            <div className={styles.summaryRow} style={{ color: '#27ae60' }}>
              <span>{t('checkout.afterDiscount')} ({appliedCoupon.discount}%)</span>
              <span>{formatPrice(subtotal, locale)}</span>
            </div>
          )}
          <div className={styles.summaryRow}>
            <span>{t('checkout.shipping')} ({locale === 'en' ? (governorateMap[selectedGov] || selectedGov) : selectedGov})</span>
            <span>
              {isFreeShippingQualified ? (
                <span style={{ color: '#27ae60', fontWeight: 'bold' }}>{t('common.free')}</span>
              ) : (
                formatPrice(shippingCost, locale)
              )}
            </span>
          </div>

          {qualifiesForBundleFreeShipping && (
            <div style={{ fontSize: '0.82rem', color: '#1e8449', backgroundColor: '#e8f8f5', padding: '6px 10px', borderRadius: '6px', marginTop: '6px', fontWeight: 600 }}>
              {locale === 'en'
                ? '🎁 Free shipping applied via bundle offer!'
                : '🎁 شحن مجاني مفعّل عبر عرض الباندل!'}
            </div>
          )}

          {hasBundlesInCart &&
            !isFreeShippingQualified &&
            shippingSettings.free_shipping_enabled &&
            !qualifiesForThresholdFreeShipping &&
            activeTotalPrice >= shippingSettings.free_shipping_threshold && (
              <div style={{ fontSize: '0.8rem', color: '#8a6d1a', backgroundColor: '#fff8e1', border: '1px solid #ffe082', padding: '7px 10px', borderRadius: '6px', marginTop: '6px', lineHeight: 1.5 }}>
                {locale === 'en'
                  ? `Note: Free shipping on orders over ${formatPrice(shippingSettings.free_shipping_threshold, locale)} applies to individual products only (${formatPrice(nonBundleSubtotal, locale)}) and excludes bundles.`
                  : `ملاحظة: الشحن المجاني للطلبات فوق ${formatPrice(shippingSettings.free_shipping_threshold, locale)} ينطبق على المنتجات الفردية فقط (${formatPrice(nonBundleSubtotal, locale)}) ولا يشمل الباندلز.`}
              </div>
            )}
          
          <hr className={styles.divider} />
          
          <div className={`${styles.summaryRow} ${styles.totalRow}`}>
            <span>{t('checkout.totalRequired')}</span>
            <span>{formatPrice(finalTotal, locale)}</span>
          </div>
          
          <div style={{ marginBottom: 'var(--spacing-md)', backgroundColor: '#f9f9f9', padding: '16px', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
            <h3 style={{ marginBottom: '12px', fontSize: '1.1rem' }}>{t('checkout.paymentMethod')}</h3>
            
            <div style={{ display: 'flex', gap: '16px', marginBottom: '16px', flexWrap: 'wrap' }}>
              {paymentSettings.cod_enabled && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input 
                    type="radio" 
                    name="paymentMethod" 
                    value="cod" 
                    checked={formData.paymentMethod === 'cod'} 
                    onChange={handleInputChange} 
                  />
                  {locale === 'en' ? t('checkout.codTitle') : paymentSettings.cod_title}
                </label>
              )}
              {paymentSettings.wallet_enabled && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input 
                    type="radio" 
                    name="paymentMethod" 
                    value="wallet" 
                    checked={formData.paymentMethod === 'wallet'} 
                    onChange={handleInputChange} 
                  />
                  {locale === 'en' ? t('checkout.walletTitle') : paymentSettings.wallet_title}
                </label>
              )}
              {!paymentSettings.cod_enabled && !paymentSettings.wallet_enabled && (
                <div style={{ color: '#e74c3c', fontSize: '0.9rem' }}>
                  {t('checkout.noPaymentMethods')}
                </div>
              )}
            </div>
            
            {formData.paymentMethod === 'cod' && paymentSettings.cod_enabled && (
              <div style={{ padding: '12px', backgroundColor: '#fff3cd', borderRadius: '4px', border: '1px solid #ffeeba', marginBottom: '16px' }}>
                <p style={{ marginBottom: '8px', fontSize: '0.9rem', color: '#856404' }}>
                  <strong>{t('checkout.codNoticeLabel')}</strong>{' '}
                  {depositAmount > 0 ? (
                    locale === 'en' ? (
                      <span>
                        Please transfer (<strong>{formatPrice(depositAmount, locale)}</strong>) as an advance deposit to confirm your order, and the remaining amount (<strong>{formatPrice(Math.max(0, finalTotal - depositAmount), locale)}</strong>) will be paid upon delivery.
                      </span>
                    ) : (
                      <span>
                        برجاء تحويل (<strong>{formatPrice(depositAmount, locale)}</strong>) كعربون لتأكيد طلبك، وسيتم دفع باقي المبلغ (<strong>{formatPrice(Math.max(0, finalTotal - depositAmount), locale)}</strong>) عند الاستلام.
                      </span>
                    )
                  ) : (
                    locale === 'en' ? (
                      <span>The total amount (<strong>{formatPrice(finalTotal, locale)}</strong>) will be paid in cash upon delivery.</span>
                    ) : (
                      <span>سيتم دفع إجمالي المبلغ (<strong>{formatPrice(finalTotal, locale)}</strong>) نقداً عند الاستلام.</span>
                    )
                  )}
                </p>
                {depositAmount > 0 && (
                  <>
                    <ul style={{ marginBottom: '12px', fontSize: '0.9rem', color: '#856404', paddingInlineStart: '20px' }}>
                      {paymentSettings.wallet_instapay && (
                        <li>{t('checkout.instapay')} <strong style={{ direction: 'ltr', display: 'inline-block' }}>{paymentSettings.wallet_instapay}</strong> <CopyButton text={paymentSettings.wallet_instapay} color="#856404" copyLabel={t('common.copy')} copiedLabel={t('common.copied')} /></li>
                      )}
                      {paymentSettings.wallet_vodafone_cash && (
                        <li>{t('checkout.wallets')} <strong style={{ direction: 'ltr', display: 'inline-block' }}>{paymentSettings.wallet_vodafone_cash}</strong> <CopyButton text={paymentSettings.wallet_vodafone_cash} color="#856404" copyLabel={t('common.copy')} copiedLabel={t('common.copied')} /></li>
                      )}
                    </ul>
                    <div className={styles.formGroup} style={{ marginBottom: '12px' }}>
                      <label htmlFor="walletReferenceCod" style={{ fontSize: '0.9rem', color: '#856404' }}>{t('checkout.refNumberLabel')}</label>
                      <input 
                        type="text" 
                        id="walletReferenceCod" 
                        name="walletReference" 
                        required={depositAmount > 0} 
                        value={formData.walletReference} 
                        onChange={handleInputChange} 
                        placeholder={t('checkout.refNumberPlaceholder')}
                        style={{ border: '1px solid #ffeeba' }}
                      />
                    </div>
                    <div className={styles.formGroup} style={{ marginBottom: 0 }}>
                      <label htmlFor="paymentReceiptCod" style={{ fontSize: '0.9rem', color: '#856404' }}>
                        {t('checkout.uploadReceiptLabel')} {paymentSettings.require_receipt_upload ? '*' : t('checkout.uploadReceiptOptional')}
                      </label>
                      <input 
                        type="file" 
                        id="paymentReceiptCod" 
                        accept="image/*"
                        required={paymentSettings.require_receipt_upload && depositAmount > 0}
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            setPaymentReceipt(e.target.files[0]);
                          }
                        }}
                        style={{ border: '1px solid #ffeeba', padding: '8px', backgroundColor: 'white', borderRadius: '4px', width: '100%' }}
                      />
                      {paymentReceipt && formData.paymentMethod === 'cod' && (
                        <div style={{ marginTop: '6px', fontSize: '0.85rem', color: '#856404', fontWeight: 'bold' }}>
                          {t('checkout.receiptAttached')} {paymentReceipt.name} ({(paymentReceipt.size / (1024 * 1024)).toFixed(2)} MB)
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {formData.paymentMethod === 'wallet' && paymentSettings.wallet_enabled && (
              <div style={{ padding: '12px', backgroundColor: '#e8f8f5', borderRadius: '4px', border: '1px solid #27ae60' }}>
                <p style={{ marginBottom: '8px', fontSize: '0.9rem', color: '#1e8449' }}>
                  <strong>
                    {locale === 'en' 
                      ? `Please transfer the total amount (${formatPrice(finalTotal, locale)}) to one of the following accounts:` 
                      : `${paymentSettings.wallet_instructions} (${formatPrice(finalTotal, locale)}):`}
                  </strong>
                </p>
                <ul style={{ marginBottom: '12px', fontSize: '0.9rem', color: '#1e8449', paddingInlineStart: '20px' }}>
                  {paymentSettings.wallet_instapay && (
                    <li>{t('checkout.instapay')} <strong style={{ direction: 'ltr', display: 'inline-block' }}>{paymentSettings.wallet_instapay}</strong> <CopyButton text={paymentSettings.wallet_instapay} color="#1e8449" copyLabel={t('common.copy')} copiedLabel={t('common.copied')} /></li>
                  )}
                  {paymentSettings.wallet_vodafone_cash && (
                    <li>{t('checkout.wallets')} <strong style={{ direction: 'ltr', display: 'inline-block' }}>{paymentSettings.wallet_vodafone_cash}</strong> <CopyButton text={paymentSettings.wallet_vodafone_cash} color="#1e8449" copyLabel={t('common.copy')} copiedLabel={t('common.copied')} /></li>
                  )}
                </ul>
                <div className={styles.formGroup} style={{ marginBottom: '12px' }}>
                  <label htmlFor="walletReferenceWallet" style={{ fontSize: '0.9rem', color: '#1e8449' }}>{t('checkout.refNumberLabel')}</label>
                  <input 
                    type="text" 
                    id="walletReferenceWallet" 
                    name="walletReference" 
                    required={formData.paymentMethod === 'wallet'} 
                    value={formData.walletReference} 
                    onChange={handleInputChange} 
                    placeholder={t('checkout.refNumberPlaceholder')}
                    style={{ border: '1px solid #27ae60' }}
                  />
                </div>
                <div className={styles.formGroup} style={{ marginBottom: 0 }}>
                  <label htmlFor="paymentReceiptWallet" style={{ fontSize: '0.9rem', color: '#1e8449' }}>
                    {t('checkout.uploadReceiptLabel')} {paymentSettings.require_receipt_upload ? '*' : t('checkout.uploadReceiptOptional')}
                  </label>
                  <input 
                    type="file" 
                    id="paymentReceiptWallet" 
                    accept="image/*"
                    required={paymentSettings.require_receipt_upload && formData.paymentMethod === 'wallet'}
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        setPaymentReceipt(e.target.files[0]);
                      }
                    }}
                    style={{ border: '1px solid #27ae60', padding: '8px', backgroundColor: 'white', borderRadius: '4px', width: '100%' }}
                  />
                  {paymentReceipt && formData.paymentMethod === 'wallet' && (
                    <div style={{ marginTop: '6px', fontSize: '0.85rem', color: '#1e8449', fontWeight: 'bold' }}>
                      {t('checkout.receiptAttached')} {paymentReceipt.name} ({(paymentReceipt.size / (1024 * 1024)).toFixed(2)} MB)
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          
          {errorMsg && (
            <div style={{ color: '#c62828', backgroundColor: '#ffebee', padding: '12px', borderRadius: '6px', marginBottom: 'var(--spacing-md)', fontSize: '0.95rem', lineHeight: 1.6 }}>
              <div>{errorMsg}</div>
              {!isExpressMode && (
                <div style={{ marginTop: '6px' }}>
                  <Link href="/cart" style={{ color: '#8e0000', fontWeight: 'bold', textDecoration: 'underline' }}>
                    {locale === 'en' ? 'Review Shopping Cart' : 'مراجعة سلة المشتريات'}
                  </Link>
                </div>
              )}
            </div>
          )}
          
          <button 
            type="submit" 
            className={`btn-primary ${styles.submitBtn}`} 
            disabled={isSubmitting}
          >
            {isSubmitting ? t('checkout.confirmingOrderBtn') : t('checkout.confirmOrderBtn')}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={null}>
      <CheckoutContent />
    </Suspense>
  );
}
