"use client";

import { useSyncExternalStore } from "react";
import {
  CART_STORAGE_KEY,
  type Cart,
  addToCart,
  cartCount,
  cartSchema,
  normalizeCart,
  parseCart,
  removeFromCart,
  setQuantity as setLineQuantity,
} from "@/lib/cart";

const CART_CHANGED_EVENT = "smarthome:cart-changed";
const EMPTY_CART: Cart = [];

// Snapshot cache: useSyncExternalStore needs a stable identity while the stored value is unchanged.
let cachedRaw: string | null = null;
let cachedCart: Cart = EMPTY_CART;

function isValidStoredCart(raw: string): boolean {
  try {
    return cartSchema.safeParse(JSON.parse(raw)).success;
  } catch {
    return false;
  }
}

function cacheSnapshot(raw: string | null, cart: Cart): Cart {
  cachedRaw = raw;
  cachedCart = cart.length === 0 ? EMPTY_CART : cart;
  return cachedCart;
}

function readCart(): Cart {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (raw === cachedRaw) return cachedCart;
    if (raw === null) return cacheSnapshot(null, EMPTY_CART);
    if (!isValidStoredCart(raw)) {
      window.localStorage.removeItem(CART_STORAGE_KEY);
      console.warn("Dropped corrupt cart from localStorage");
      return cacheSnapshot(null, EMPTY_CART);
    }
    return cacheSnapshot(raw, parseCart(raw));
  } catch {
    return EMPTY_CART;
  }
}

function subscribe(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(CART_CHANGED_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CART_CHANGED_EVENT, callback);
  };
}

function writeCart(next: Cart): void {
  const normalized = normalizeCart(next);
  try {
    if (normalized.length === 0) {
      window.localStorage.removeItem(CART_STORAGE_KEY);
    } else {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(normalized));
    }
  } catch {
    console.warn("Could not save the cart to localStorage");
  }
  window.dispatchEvent(new Event(CART_CHANGED_EVENT));
}

function add(productId: number, quantity = 1): void {
  writeCart(addToCart(readCart(), productId, quantity));
}

function setQuantity(productId: number, quantity: number): void {
  writeCart(setLineQuantity(readCart(), productId, quantity));
}

function remove(productId: number): void {
  writeCart(removeFromCart(readCart(), productId));
}

function clear(): void {
  writeCart([]);
}

export function useCart() {
  const cart = useSyncExternalStore(subscribe, readCart, () => EMPTY_CART);
  return { cart, count: cartCount(cart), add, setQuantity, remove, clear };
}
