"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/auth";
import { getLocale } from "next-intl/server";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";
import { getDb } from "@/db/client";
import { checkoutSchema, createOrder, EmptyCartError, UnknownProductError } from "@/lib/orders";

export type CheckoutError = "invalid" | "emptyCart" | "unknownProduct" | "unexpected";

export type PlaceOrderState =
  { ok: true; orderId: number } | { ok: false; error: CheckoutError } | null;

/**
 * Maps specific errors to their corresponding CheckoutError types.
 */
function toCheckoutError(error: unknown): CheckoutError {
  if (error instanceof EmptyCartError) {
    return "emptyCart";
  }
  if (error instanceof UnknownProductError) {
    return "unknownProduct";
  }
  console.error("Checkout failed", error);
  return "unexpected";
}

export async function placeOrderAction(
  _prev: PlaceOrderState,
  formData: FormData,
): Promise<PlaceOrderState> {
  // 1. Authenticate user
  const session = await auth();
  if (!session?.user) {
    redirect("/login?redirectTo=/checkout");
  }

  // Parse user ID
  const userIdResult = z.coerce.number().int().positive().safeParse(session.user.id);
  if (!userIdResult.success) {
    redirect("/login?redirectTo=/checkout");
  }
  const userId = userIdResult.data;

  // 2. Validate form data
  const parseResult = checkoutSchema.safeParse({
    customerName: formData.get("customerName"),
    customerAddress: formData.get("customerAddress"),
    customerEmail: formData.get("customerEmail"),
    cart: formData.get("cart"),
  });

  if (!parseResult.success) {
    return { ok: false, error: "invalid" };
  }

  const data = parseResult.data;

  // 3. Get locale
  const raw = await getLocale();
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;

  // 4. Create order
  try {
    const { id } = createOrder(
      getDb(),
      {
        userId,
        customer: {
          name: data.customerName,
          address: data.customerAddress,
          email: data.customerEmail,
        },
        cart: data.cart,
        locale,
      },
      Date.now(),
    );

    return { ok: true, orderId: id };
  } catch (error) {
    return { ok: false, error: toCheckoutError(error) };
  }
}
