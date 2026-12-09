import { z } from "zod";

export const CART_STORAGE_KEY = "smarthome.cart.v1";
export const MAX_CART_LINES = 20;
export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 99;

export const cartSchema = z
  .array(
    z.object({
      productId: z.number().int().positive(),
      quantity: z.number().int(),
    }),
  )
  .max(MAX_CART_LINES);

export type Cart = z.infer<typeof cartSchema>;
export type CartLine = Cart[number];

export type CartProduct = {
  id: number;
  priceCents: number;
};

export type DetailedCartLine<P extends CartProduct> = {
  product: P;
  quantity: number;
  lineCents: number;
};

export function parseCart(raw: string | null): Cart {
  if (raw === null) return [];
  try {
    const parsed = JSON.parse(raw);
    const validated = cartSchema.parse(parsed);
    return normalizeCart(validated);
  } catch {
    return [];
  }
}

export function normalizeCart(cart: Cart): Cart {
  // A Map keeps first-seen order and merges duplicate product ids
  const merged = new Map<number, number>();
  for (const line of cart) {
    merged.set(line.productId, (merged.get(line.productId) ?? 0) + line.quantity);
  }

  return [...merged.entries()].slice(0, MAX_CART_LINES).map(([productId, quantity]) => ({
    productId,
    quantity: Math.max(MIN_QUANTITY, Math.min(MAX_QUANTITY, quantity)),
  }));
}

export function addToCart(cart: Cart, productId: number, quantity: number = 1): Cart {
  return normalizeCart([...cart, { productId, quantity }]);
}

export function setQuantity(cart: Cart, productId: number, quantity: number): Cart {
  return cart
    .map((line) => {
      if (line.productId === productId) {
        if (quantity < MIN_QUANTITY) return null;
        return {
          productId,
          quantity: Math.max(MIN_QUANTITY, Math.min(MAX_QUANTITY, quantity)),
        };
      }
      return line;
    })
    .filter((line): line is CartLine => line !== null);
}

export function removeFromCart(cart: Cart, productId: number): Cart {
  return cart.filter((line) => line.productId !== productId);
}

export function cartCount(cart: Cart): number {
  return cart.reduce((sum, line) => sum + line.quantity, 0);
}

export function cartLines<P extends CartProduct>(
  cart: Cart,
  products: readonly P[],
): { lines: DetailedCartLine<P>[]; totalCents: number } {
  const validIds = new Set(products.map((p) => p.id));
  const merged = new Map<number, { product: P; quantity: number }>();

  for (const line of cart) {
    if (!validIds.has(line.productId)) continue;

    const existing = merged.get(line.productId);
    if (existing) {
      existing.quantity += line.quantity;
    } else {
      const product = products.find((p) => p.id === line.productId);
      if (product) {
        merged.set(line.productId, { product, quantity: line.quantity });
      }
    }
  }

  const lines: DetailedCartLine<P>[] = [];
  let totalCents = 0;

  for (const entry of merged.values()) {
    const lineCents = entry.product.priceCents * entry.quantity;
    lines.push({ product: entry.product, quantity: entry.quantity, lineCents });
    totalCents += lineCents;
  }

  return { lines, totalCents };
}
