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
  is_available?: boolean;
};

type CartContextType = {
  cart: CartItem[];
  addToCart: (product: Product, quantity?: number) => void;
  removeFromCart: (productId: number) => void;
  updateQuantity: (productId: number, quantity: number) => void;
  syncCartProducts: (updates: ProductStockSyncItem[]) => void;
  clearCart: () => void;
  totalItems: number;
  totalPrice: number;
};

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load from local storage on mount
  useEffect(() => {
    const savedCart = localStorage.getItem('yuri_glow_cart');
    if (savedCart) {
      try {
        setCart(JSON.parse(savedCart));
      } catch (e) {
        console.error("Failed to parse cart", e);
      }
    }
    setIsLoaded(true);
  }, []);

  // Save to local storage on change
  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem('yuri_glow_cart', JSON.stringify(cart));
    }
  }, [cart, isLoaded]);

  const addToCart = (product: Product, quantity: number = 1) => {
    // Track Add To Cart in database (metric counter + per-product event)
    trackMetric(2).catch(console.error);
    trackCartEvent(product.id, 'add', quantity).catch(console.error);

    // Send GA event for add to cart
    sendGAEvent('event', 'add_to_cart', {
      currency: 'EGP',
      value: product.price * quantity,
      items: [
        {
          item_id: product.id,
          item_name: product.name,
          price: product.price,
          quantity: quantity
        }
      ]
    });

    // Send Meta Pixel event for add to cart
    import('@/utils/fpixel').then(({ trackEvent }) => {
      trackEvent('AddToCart', {
        content_name: product.name,
        content_ids: [product.id],
        content_type: 'product',
        value: product.price * quantity,
        currency: 'EGP',
      });
    });

    // Send TikTok Pixel event for add to cart
    import('@/utils/ttpixel').then(({ trackTikTokEvent }) => {
      trackTikTokEvent('AddToCart', {
        contents: [
          {
            content_id: String(product.id),
            content_name: product.name,
            content_type: 'product',
          }
        ],
        value: product.price * quantity,
        currency: 'EGP',
      });
    });

    setCart(prevCart => {
      const existingItem = prevCart.find(item => item.product.id === product.id);
      
      const maxStock = product.stock_quantity ?? 99; // Default max if not tracked

      if (existingItem) {
        const newQuantity = Math.min(maxStock, existingItem.quantity + quantity);
        return prevCart.map(item =>
          item.product.id === product.id
            ? { ...item, quantity: newQuantity }
            : item
        );
      }
      
      const initialQuantity = Math.min(maxStock, quantity);
      return [...prevCart, { product, quantity: initialQuantity }];
    });
  };

  const removeFromCart = (productId: number) => {
    // Track remove from cart event in database
    trackCartEvent(productId, 'remove').catch(console.error);

    setCart(prevCart => {
      const itemToRemove = prevCart.find(item => item.product.id === productId);
      if (itemToRemove) {
        // Send GA event for remove from cart
        sendGAEvent('event', 'remove_from_cart', {
          currency: 'EGP',
          value: itemToRemove.product.price * itemToRemove.quantity,
          items: [
            {
              item_id: itemToRemove.product.id,
              item_name: itemToRemove.product.name,
              price: itemToRemove.product.price,
              quantity: itemToRemove.quantity
            }
          ]
        });
      }
      return prevCart.filter(item => item.product.id !== productId);
    });
  };

  const updateQuantity = (productId: number, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    
    setCart(prevCart =>
      prevCart.map(item => {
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
      let changed = false;
      const nextCart = prevCart.map((item) => {
        const fresh = updateMap.get(item.product.id);
        if (!fresh) return item;

        const nextStock =
          fresh.stock_quantity !== undefined && fresh.stock_quantity !== null
            ? fresh.stock_quantity
            : undefined;
        const nextPrice =
          typeof fresh.price === 'number' ? fresh.price : item.product.price;
        const nextIsBundle =
          fresh.is_bundle !== undefined ? fresh.is_bundle : item.product.is_bundle;
        const nextIsAvailable =
          fresh.is_available !== undefined ? fresh.is_available : item.product.is_available;

        if (
          item.product.stock_quantity === nextStock &&
          item.product.price === nextPrice &&
          item.product.is_bundle === nextIsBundle &&
          item.product.is_available === nextIsAvailable
        ) {
          return item;
        }

        changed = true;
        return {
          ...item,
          product: {
            ...item.product,
            price: nextPrice,
            stock_quantity: nextStock,
            ...(nextIsBundle !== undefined ? { is_bundle: nextIsBundle } : {}),
            ...(nextIsAvailable !== undefined ? { is_available: nextIsAvailable } : {}),
          },
        };
      });

      return changed ? nextCart : prevCart;
    });
  }, []);

  const clearCart = () => {
    setCart([]);
  };

  const totalItems = cart.reduce((total, item) => total + item.quantity, 0);

  // Calculate total price directly from numbers
  const totalPrice = cart.reduce((total, item) => {
    return total + item.product.price * item.quantity;
  }, 0);

  return (
    <CartContext.Provider value={{ cart, addToCart, removeFromCart, updateQuantity, syncCartProducts, clearCart, totalItems, totalPrice }}>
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
