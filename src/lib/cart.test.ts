import { describe, expect, it } from "vitest";
import {
  type Cart,
  parseCart,
  normalizeCart,
  addToCart,
  setQuantity,
  removeFromCart,
  cartCount,
  cartLines,
} from "./cart";

describe("parseCart", () => {
  it("null input returns empty array", () => {
    expect(parseCart(null)).toEqual([]);
  });

  it("corrupt JSON returns empty array", () => {
    expect(parseCart("{not json")).toEqual([]);
  });

  it("wrong shape - object returns empty array", () => {
    expect(parseCart(JSON.stringify({}))).toEqual([]);
  });

  it("wrong shape - string items returns empty array", () => {
    expect(parseCart('["item1", "item2"]')).toEqual([]);
  });

  it("wrong shape - productId 0 returns empty array", () => {
    expect(parseCart('[{"productId": 0, "quantity": 1}]')).toEqual([]);
  });

  it("wrong shape - productId -1 returns empty array", () => {
    expect(parseCart('[{"productId": -1, "quantity": 1}]')).toEqual([]);
  });

  it("wrong shape - productId 1.5 returns empty array", () => {
    expect(parseCart('[{"productId": 1.5, "quantity": 1}]')).toEqual([]);
  });

  it("wrong shape - quantity string returns empty array", () => {
    expect(parseCart('[{"productId": 1, "quantity": "2"}]')).toEqual([]);
  });

  it("wrong shape - quantity 1.5 returns empty array", () => {
    expect(parseCart('[{"productId": 1, "quantity": 1.5}]')).toEqual([]);
  });

  it("more than 20 lines returns empty array", () => {
    const lines = Array.from({ length: 21 }, (_, i) => ({
      productId: i + 1,
      quantity: 1,
    }));
    expect(parseCart(JSON.stringify(lines))).toEqual([]);
  });

  it("valid JSON stored cart is returned", () => {
    const lines = [
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 3 },
    ];
    expect(parseCart(JSON.stringify(lines))).toEqual(lines);
  });
});

describe("parseCart normalization", () => {
  it("huge quantity 1000 clamped to 99", () => {
    const lines = [{ productId: 1, quantity: 1000 }];
    expect(parseCart(JSON.stringify(lines))).toEqual([{ productId: 1, quantity: 99 }]);
  });

  it("negative quantity -5 clamped to 1", () => {
    const lines = [{ productId: 1, quantity: -5 }];
    expect(parseCart(JSON.stringify(lines))).toEqual([{ productId: 1, quantity: 1 }]);
  });

  it("duplicates merged (sum, clamped to 99, first-seen order)", () => {
    const lines = [
      { productId: 1, quantity: 5 },
      { productId: 1, quantity: 10 },
      { productId: 2, quantity: 3 },
    ];
    expect(parseCart(JSON.stringify(lines))).toEqual([
      { productId: 1, quantity: 15 },
      { productId: 2, quantity: 3 },
    ]);
  });
});

describe("normalizeCart", () => {
  it("valid cart is returned unchanged", () => {
    const cart: Cart = [{ productId: 1, quantity: 2 }];
    expect(normalizeCart(cart)).toEqual(cart);
  });

  it("clamps quantity to MAX_QUANTITY", () => {
    const cart: Cart = [{ productId: 1, quantity: 150 }];
    expect(normalizeCart(cart)).toEqual([{ productId: 1, quantity: 99 }]);
  });

  it("clamps quantity to MIN_QUANTITY", () => {
    const cart: Cart = [{ productId: 1, quantity: 0 }];
    expect(normalizeCart(cart)).toEqual([{ productId: 1, quantity: 1 }]);
  });

  it("handles empty cart", () => {
    expect(normalizeCart([])).toEqual([]);
  });
});

describe("addToCart", () => {
  it("adds new product", () => {
    const cart: Cart = [{ productId: 1, quantity: 2 }];
    const result = addToCart(cart, 2, 3);
    expect(result).toEqual([
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 3 },
    ]);
    expect(result).not.toBe(cart);
  });

  it("merges with existing product", () => {
    const cart: Cart = [{ productId: 1, quantity: 2 }];
    const result = addToCart(cart, 1, 3);
    expect(result).toEqual([{ productId: 1, quantity: 5 }]);
    expect(result).not.toBe(cart);
  });

  it("does not mutate input cart", () => {
    const cart: Cart = [{ productId: 1, quantity: 2 }];
    const original = JSON.stringify(cart);
    addToCart(cart, 2, 3);
    expect(JSON.stringify(cart)).toBe(original);
  });

  it("clamps quantity to MAX_QUANTITY", () => {
    const cart: Cart = [{ productId: 1, quantity: 2 }];
    const result = addToCart(cart, 1, 150);
    expect(result).toEqual([{ productId: 1, quantity: 99 }]);
  });

  it("handles empty cart", () => {
    const result = addToCart([], 1, 2);
    expect(result).toEqual([{ productId: 1, quantity: 2 }]);
  });
});

describe("setQuantity", () => {
  it("changes quantity", () => {
    const cart: Cart = [{ productId: 1, quantity: 2 }];
    const result = setQuantity(cart, 1, 5);
    expect(result).toEqual([{ productId: 1, quantity: 5 }]);
    expect(result).not.toBe(cart);
  });

  it("removes line when quantity < MIN_QUANTITY", () => {
    const cart: Cart = [
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 3 },
    ];
    const result = setQuantity(cart, 1, 0);
    expect(result).toEqual([{ productId: 2, quantity: 3 }]);
  });

  it("keeps line when quantity == MIN_QUANTITY", () => {
    const cart: Cart = [{ productId: 1, quantity: 2 }];
    const result = setQuantity(cart, 1, 1);
    expect(result).toEqual([{ productId: 1, quantity: 1 }]);
  });

  it("clamps quantity to MAX_QUANTITY", () => {
    const cart: Cart = [{ productId: 1, quantity: 2 }];
    const result = setQuantity(cart, 1, 150);
    expect(result).toEqual([{ productId: 1, quantity: 99 }]);
  });

  it("unknown productId unchanged", () => {
    const cart: Cart = [{ productId: 1, quantity: 2 }];
    const result = setQuantity(cart, 999, 5);
    expect(result).toEqual([{ productId: 1, quantity: 2 }]);
  });

  it("does not mutate input cart", () => {
    const cart: Cart = [{ productId: 1, quantity: 2 }];
    const original = JSON.stringify(cart);
    setQuantity(cart, 1, 5);
    expect(JSON.stringify(cart)).toBe(original);
  });
});

describe("removeFromCart", () => {
  it("removes product", () => {
    const cart: Cart = [
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 3 },
    ];
    const result = removeFromCart(cart, 1);
    expect(result).toEqual([{ productId: 2, quantity: 3 }]);
  });

  it("handles unknown productId", () => {
    const cart: Cart = [{ productId: 1, quantity: 2 }];
    const result = removeFromCart(cart, 999);
    expect(result).toEqual([{ productId: 1, quantity: 2 }]);
  });

  it("handles empty cart", () => {
    const result = removeFromCart([], 1);
    expect(result).toEqual([]);
  });

  it("does not mutate input cart", () => {
    const cart: Cart = [
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 3 },
    ];
    const original = JSON.stringify(cart);
    removeFromCart(cart, 1);
    expect(JSON.stringify(cart)).toBe(original);
  });
});

describe("cartCount", () => {
  it("counts total items", () => {
    const cart: Cart = [
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 3 },
    ];
    expect(cartCount(cart)).toBe(5);
  });

  it("handles empty cart", () => {
    expect(cartCount([])).toBe(0);
  });
});

describe("cartLines", () => {
  it("drops unknown product ids", () => {
    const cart: Cart = [
      { productId: 1, quantity: 2 },
      { productId: 999, quantity: 3 },
    ];
    const products = [{ id: 1, priceCents: 1000 }];
    const result = cartLines(cart, products);
    expect(result.lines).toEqual([{ product: products[0], quantity: 2, lineCents: 2000 }]);
    expect(result.totalCents).toBe(2000);
  });

  it("computes line and total cents", () => {
    const cart: Cart = [
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 3 },
    ];
    const products = [
      { id: 1, priceCents: 1000 },
      { id: 2, priceCents: 2000 },
    ];
    const result = cartLines(cart, products);
    expect(result.lines).toEqual([
      { product: products[0], quantity: 2, lineCents: 2000 },
      { product: products[1], quantity: 3, lineCents: 6000 },
    ]);
    expect(result.totalCents).toBe(8000);
  });

  it("empty cart gives total 0", () => {
    const cart: Cart = [];
    const products = [{ id: 1, priceCents: 1000 }];
    const result = cartLines(cart, products);
    expect(result.lines).toEqual([]);
    expect(result.totalCents).toBe(0);
  });

  it("handles products with missing ids", () => {
    const cart: Cart = [
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 3 },
    ];
    const products = [{ id: 1, priceCents: 1000 }];
    const result = cartLines(cart, products);
    expect(result.lines).toEqual([{ product: products[0], quantity: 2, lineCents: 2000 }]);
    expect(result.totalCents).toBe(2000);
  });
});
