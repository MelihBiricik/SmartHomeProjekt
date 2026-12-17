import type { Db } from "@/db/client";
import { orders, orderItems, products, type Order } from "@/db/schema";
import type { Locale } from "@/i18n/config";
import { normalizeCart, parseCart, type Cart } from "./cart";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";

// Constants
export const MAX_NAME_LENGTH = 100;
export const MAX_ADDRESS_LENGTH = 300;
export const MAX_EMAIL_LENGTH = 254;

// Zod schema for checkout
export const checkoutSchema = z.object({
  customerName: z.string().trim().min(1).max(MAX_NAME_LENGTH),
  customerAddress: z.string().trim().min(1).max(MAX_ADDRESS_LENGTH),
  customerEmail: z.string().trim().toLowerCase().pipe(z.string().email().max(MAX_EMAIL_LENGTH)),
  cart: z.string().transform((raw) => parseCart(raw)),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;

// Custom errors
export class UnknownProductError extends Error {
  constructor() {
    super("One or more products in the cart are unknown");
    this.name = "UnknownProductError";
  }
}

export class EmptyCartError extends Error {
  constructor() {
    super("Cart cannot be empty");
    this.name = "EmptyCartError";
  }
}

// Types
export type OrderCustomer = { name: string; address: string; email: string };

export type CreateOrderInput = {
  userId: number;
  customer: OrderCustomer;
  cart: Cart;
  locale: Locale;
};

export type OrderItemDetail = {
  productId: number;
  productName: string;
  quantity: number;
  unitPriceCents: number;
  lineCents: number;
};

export type OrderDetail = {
  id: number;
  status: Order["status"];
  customerName: string;
  customerEmail: string;
  customerAddress: string;
  totalCents: number;
  createdAt: number;
  items: OrderItemDetail[];
};

export type OrderViewer = { userId: number; role: "admin" | "user" };

export type OrderSummary = {
  id: number;
  status: Order["status"];
  totalCents: number;
  createdAt: number;
  itemCount: number;
};

// Helper: Get product name based on locale
function getProductName(product: typeof products.$inferSelect, locale: Locale): string {
  return locale === "de" ? product.nameDe : product.nameEn;
}

// Helper: Compute line cents
function computeLineCents(quantity: number, unitPriceCents: number): number {
  return quantity * unitPriceCents;
}

// Create order
export function createOrder(db: Db, input: CreateOrderInput, now: number): { id: number } {
  const lines = normalizeCart(input.cart);

  if (lines.length === 0) {
    throw new EmptyCartError();
  }

  const productIds = lines.map((line) => line.productId);

  const result = db.transaction((tx) => {
    // Check active products
    const activeProducts = tx
      .select()
      .from(products)
      .where(and(eq(products.active, true), inArray(products.id, productIds)))
      .all();

    const foundProducts = new Map<number, typeof products.$inferSelect>();
    for (const product of activeProducts) {
      foundProducts.set(product.id, product);
    }

    // Validate all products exist
    for (const line of lines) {
      if (!foundProducts.has(line.productId)) {
        throw new UnknownProductError();
      }
    }

    // Compute totals
    let totalCents = 0;
    const itemsToInsert = lines.map((line) => {
      const product = foundProducts.get(line.productId)!;
      const unitPriceCents = product.priceCents;
      const lineCents = computeLineCents(line.quantity, unitPriceCents);
      totalCents += lineCents;

      return {
        orderId: 0, // Placeholder, will be set after order insert
        productId: line.productId,
        quantity: line.quantity,
        unitPriceCents,
        productName: getProductName(product, input.locale),
      };
    });

    // Insert order
    const order = tx
      .insert(orders)
      .values({
        userId: input.userId,
        customerName: input.customer.name,
        customerEmail: input.customer.email,
        customerAddress: input.customer.address,
        totalCents,
        createdAt: now,
      })
      .returning()
      .get();

    // Update items with order ID
    for (const item of itemsToInsert) {
      item.orderId = order.id;
    }

    // Insert items
    tx.insert(orderItems).values(itemsToInsert).run();

    return order;
  });

  return { id: result.id };
}

// Get order for viewer
export function getOrderForViewer(
  db: Db,
  orderId: number,
  viewer: OrderViewer,
): OrderDetail | null {
  const order = db.select().from(orders).where(eq(orders.id, orderId)).get();

  if (!order) {
    return null;
  }

  // Check access
  if (order.userId !== viewer.userId && viewer.role !== "admin") {
    return null;
  }

  const items = db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId))
    .orderBy(orderItems.id)
    .all();

  const orderDetail: OrderDetail = {
    id: order.id,
    status: order.status,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerAddress: order.customerAddress,
    totalCents: order.totalCents,
    createdAt: order.createdAt,
    items: items.map((item) => ({
      productId: item.productId,
      productName: item.productName,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      lineCents: computeLineCents(item.quantity, item.unitPriceCents),
    })),
  };

  return orderDetail;
}

// List orders for user
export function listOrdersForUser(db: Db, userId: number): OrderSummary[] {
  const ordersWithCount = db
    .select({
      id: orders.id,
      status: orders.status,
      totalCents: orders.totalCents,
      createdAt: orders.createdAt,
      itemCount: sql<number>`coalesce(sum(${orderItems.quantity}), 0)`,
    })
    .from(orders)
    .leftJoin(orderItems, eq(orders.id, orderItems.orderId))
    .where(eq(orders.userId, userId))
    .groupBy(orders.id, orders.status, orders.totalCents, orders.createdAt)
    .orderBy(desc(orders.createdAt), desc(orders.id))
    .all();

  return ordersWithCount;
}
