"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { sendGAEvent } from '@next/third-parties/google';
import { trackMetric, trackCartEvent } from '@/app/actions/track';

export type Product = {
  id: number;
  name: string;
  name_en?: string | null;
  category: string;
  category_en?: string | null;
  price: number;
  original_price?: number | null;
  cost_price?: number;
  stock_quantity?: number;
  image: string;
  is_bundle?: boolean;
  bundle_component_ids?: number[];
  bundle_free_shipping?: boolean;
  is_available?: boolean;
};

export type CartItem = {
  product: Product;
  quantity: number;
};

export type ProductStockSyncItem = {
  id: number;
  price?: number;
  stock_quantity?: number | null;
  is_bundle?: boolean;
  bundle_free_shipping?: boolean;
  is_available?: boolean;
};

const CART_STORAGE_KEY = 'yuri_glow_cart';
const EXPRESS_STORAGE_KEY = 'yuri_glow_express_item';

type CartContextType = {
  cart: CartItem[];
  isCartLoaded: boolean;
  expressItem: CartItem | null;
  addToCart: (product: Product, quantity?: number) => void;
  startExpressCheckout: (product: Product, quantity?: number) => void;
  updateExpressQuantity: (quantity: number) => void;
  clearExpressCheckout: () => void;
  removeFromCart: (productId: number) => void;
  updateQuantity: (productId: number, quantity: number) => void;
  syncCartProducts: (updates: ProductStockSyncItem[]) => void;
  clearCart: () => void;
  totalItems: number;
  totalPrice: number;
};

const CartContext = createContext<CartContextType | undefined>(undefined);

function fireAddToCartAnalytics(product: Product, quantity: number) {
  trackMetric(2).catch(console.error);
  trackCartEvent(product.id, 'add', quantity).catch(console.error);

  sendGAEvent('event', 'add_to_cart', {
    currency: 'EGP',
    value: product.price * quantity,
    items: [
      {
        item_id: product.id,
        item_name: product.name,
        price: product.price,
        quantity,
      },
    ],
  });

  import('@/utils/fpixel').then(({ trackEvent }) => {
    trackEvent('AddToCart', {
      content_name: product.name,
      content_ids: [product.id],
      content_type: 'product',
      value: product.price * quantity,
      currency: 'EGP',
    });
  });

  import('@/utils/ttpixel').then(({ trackTikTokEvent }) => {
    trackTikTokEvent('AddToCart', {
      contents: [
        {
          content_id: String(product.id),
          content_name: product.name,
          content_type: 'product',
        },
      ],
      value: product.price * quantity,
      currency: 'EGP',
    });
  });
}

function applyProductSyncToItem(
  item: CartItem,
  updateMap: Map<number, ProductStockSyncItem>
): { item: CartItem; changed: boolean } {
  const fresh = updateMap.get(item.product.id);
  if (!fresh) return { item, changed: false };

  const nextStock =
    fresh.stock_quantity !== undefined && fresh.stock_quantity !== null
      ? fresh.stock_quantity
      : undefined;
  const nextPrice = typeof fresh.price === 'number' ? fresh.price : item.product.price;
  const nextIsBundle = fresh.is_bundle !== undefined ? fresh.is_bundle : item.product.is_bundle;
  const nextBundleFreeShipping =
    fresh.bundle_free_shipping !== undefined
      ? fresh.bundle_free_shipping
      : item.product.bundle_free_shipping;
  const nextIsAvailable =
    fresh.is_available !== undefined ? fresh.is_available : item.product.is_available;

  if (
    item.product.stock_quantity === nextStock &&
    item.product.price === nextPrice &&
    item.product.is_bundle === nextIsBundle &&
    item.product.bundle_free_shipping === nextBundleFreeShipping &&
    item.product.is_available === nextIsAvailable
  ) {
    return { item, changed: false };
  }

  return {
    changed: true,
    item: {
      ...item,
      product: {
        ...item.product,
        price: nextPrice,
        stock_quantity: nextStock,
        ...(nextIsBundle !== undefined ? { is_bundle: nextIsBundle } : {}),
        ...(nextBundleFreeShipping !== undefined
          ? { bundle_free_shipping: nextBundleFreeShipping }
          : {}),
        ...(nextIsAvailable !== undefined ? { is_available: nextIsAvailable } : {}),
      },
    },
  };
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [expressItem, setExpressItem] = useState<CartItem | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load cart and pending express-checkout item from storage on mount
  useEffect(() => {
    const savedCart = localStorage.getItem(CART_STORAGE_KEY);
    if (savedCart) {
      try {
        setCart(JSON.parse(savedCart));
      } catch (e) {
        console.error('Failed to parse cart', e);
      }
    }

    try {
      const savedExpress = sessionStorage.getItem(EXPRESS_STORAGE_KEY);
      if (savedExpress) {
        const parsed = JSON.parse(savedExpress) as CartItem;
        if (parsed?.product?.id && parsed.quantity > 0) {
          setExpressItem(parsed);
        }
      }
    } catch (e) {
      console.error('Failed to parse express checkout item', e);
    }

    setIsLoaded(true);
  }, []);

  // Save regular cart to localStorage on change
  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    }
  }, [cart, isLoaded]);

  // Save express checkout item to sessionStorage on change
  useEffect(() => {
    if (!isLoaded) return;
    try {
      if (expressItem) {
        sessionStorage.setItem(EXPRESS_STORAGE_KEY, JSON.stringify(expressItem));
      } else {
        sessionStorage.removeItem(EXPRESS_STORAGE_KEY);
      }
    } catch {
      // Ignore sessionStorage failures
    }
  }, [expressItem, isLoaded]);

  const addToCart = (product: Product, quantity: number = 1) => {
    fireAddToCartAnalytics(product, quantity);

    setCart((prevCart) => {
      const existingItem = prevCart.find((item) => item.product.id === product.id);
      const maxStock = product.stock_quantity ?? 99;

      if (existingItem) {
        const newQuantity = Math.min(maxStock, existingItem.quantity + quantity);
        return prevCart.map((item) =>
          item.product.id === product.id ? { ...item, quantity: newQuantity } : item
        );
      }

      const initialQuantity = Math.min(maxStock, quantity);
      return [...prevCart, { product, quantity: initialQuantity }];
    });
  };

  const startExpressCheckout = useCallback((product: Product, quantity: number = 1) => {
    const maxStock = product.stock_quantity ?? 99;
    const clampedQty = Math.max(1, Math.min(maxStock, Math.round(quantity) || 1));
    fireAddToCartAnalytics(product, clampedQty);

    const nextExpress: CartItem = { product, quantity: clampedQty };
    setExpressItem(nextExpress);
    try {
      sessionStorage.setItem(EXPRESS_STORAGE_KEY, JSON.stringify(nextExpress));
    } catch {
      // Ignore sessionStorage failures
    }
  }, []);

  const updateExpressQuantity = useCallback((quantity: number) => {
    setExpressItem((prev) => {
      if (!prev) return null;
      const maxStock = prev.product.stock_quantity ?? 99;
      const nextQty = Math.max(1, Math.min(maxStock, Math.round(quantity) || 1));
      const nextExpress: CartItem = { ...prev, quantity: nextQty };
      try {
        sessionStorage.setItem(EXPRESS_STORAGE_KEY, JSON.stringify(nextExpress));
      } catch {
        // Ignore sessionStorage failures
      }
      return nextExpress;
    });
  }, []);

  const clearExpressCheckout = useCallback(() => {
    setExpressItem(null);
    try {
      sessionStorage.removeItem(EXPRESS_STORAGE_KEY);
    } catch {
      // Ignore sessionStorage failures
    }
  }, []);

  const removeFromCart = (productId: number) => {
    trackCartEvent(productId, 'remove').catch(console.error);

    setCart((prevCart) => {
      const itemToRemove = prevCart.find((item) => item.product.id === productId);
      if (itemToRemove) {
        sendGAEvent('event', 'remove_from_cart', {
          currency: 'EGP',
          value: itemToRemove.product.price * itemToRemove.quantity,
          items: [
            {
              item_id: itemToRemove.product.id,
              item_name: itemToRemove.product.name,
              price: itemToRemove.product.price,
              quantity: itemToRemove.quantity,
            },
          ],
        });
      }
      return prevCart.filter((item) => item.product.id !== productId);
    });
  };

  const updateQuantity = (productId: number, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }

    setCart((prevCart) =>
      prevCart.map((item) => {
        if (item.product.id === productId) {
          const maxStock = item.product.stock_quantity ?? 99;
          return { ...item, quantity: Math.min(maxStock, quantity) };
        }
        return item;
      })
    );
  };

  const syncCartProducts = useCallback((updates: ProductStockSyncItem[]) => {
    if (!updates || updates.length === 0) return;

    const updateMap = new Map(updates.map((u) => [u.id, u]));
    setCart((prevCart) => {
      let anyChanged = false;
      const nextCart = prevCart.map((item) => {
        const res = applyProductSyncToItem(item, updateMap);
        if (res.changed) anyChanged = true;
        return res.item;
      });
      return anyChanged ? nextCart : prevCart;
    });

    setExpressItem((prevExpress) => {
      if (!prevExpress) return null;
      const res = applyProductSyncToItem(prevExpress, updateMap);
      return res.changed ? res.item : prevExpress;
    });
  }, []);

  const clearCart = () => {
    setCart([]);
  };

  const totalItems = cart.reduce((total, item) => total + item.quantity, 0);
  const totalPrice = cart.reduce((total, item) => total + item.product.price * item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        cart,
        isCartLoaded: isLoaded,
        expressItem,
        addToCart,
        startExpressCheckout,
        updateExpressQuantity,
        clearExpressCheckout,
        removeFromCart,
        updateQuantity,
        syncCartProducts,
        clearCart,
        totalItems,
        totalPrice,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
