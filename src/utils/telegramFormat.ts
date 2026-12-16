export function escapeTelegramHtml(text: string | null | undefined): string {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export interface TelegramOrderLineItem {
  productId?: number;
  name: string;
  quantity: number;
  isBundle?: boolean;
  bundleComponents?: Array<{
    productId?: number;
    name: string;
    quantity: number;
  }>;
}

/**
 * Formats ordered items for Telegram HTML messages, expanding bundle components cleanly.
 */
export function formatTelegramOrderItems(items: TelegramOrderLineItem[]): string {
  return items
    .map((item) => {
      const safeName = escapeTelegramHtml(item.name);
      if (item.isBundle && item.bundleComponents && item.bundleComponents.length > 0) {
        const totalPieces = item.bundleComponents.reduce((sum, c) => sum + c.quantity, 0);
        const compLines = item.bundleComponents
          .map((comp) => `   • ${escapeTelegramHtml(comp.name)} (x${comp.quantity})`)
          .join('\n');
        return `- 🎁 <b>${safeName}</b> (x${item.quantity})\n   ↳ مكونات الباندل (${totalPieces} قطعة للتجهيز):\n${compLines}`;
      }
      return `- ${safeName} (x${item.quantity})`;
    })
    .join('\n');
}
