"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import {
  thresholdSchema,
  upsertThreshold,
  deleteThreshold,
  ThresholdNotFoundError,
} from "@/lib/thresholds";
import { idSchema } from "@/lib/admin-rooms";
import { requireAdmin } from "@/lib/require-admin";

const PATH = "/admin/thresholds";

// Helper function to safely get a string value from FormData
function field(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  if (typeof value === "string" && value.trim() !== "") {
    return value;
  }
  return undefined;
}

export async function saveThresholdAction(formData: FormData): Promise<void> {
  await requireAdmin();

  const parsed = thresholdSchema.safeParse({
    metric: formData.get("metric"),
    roomId: field(formData, "roomId") ?? null,
    min: field(formData, "min"),
    max: field(formData, "max"),
  });

  if (!parsed.success) {
    redirect(`${PATH}?error=invalid`);
  }

  try {
    upsertThreshold(getDb(), parsed.data);
  } catch (error) {
    if (error instanceof Error && error.message.includes("FOREIGN KEY")) {
      redirect(`${PATH}?error=notFound`);
    }
    throw error;
  }

  redirect(`${PATH}?saved=1`);
}

export async function deleteThresholdAction(formData: FormData): Promise<void> {
  await requireAdmin();

  const parsed = idSchema.safeParse(formData.get("id"));

  if (!parsed.success) {
    redirect(`${PATH}?error=invalid`);
  }

  if (formData.get("confirm") !== "on") {
    redirect(`${PATH}?error=confirm`);
  }

  try {
    deleteThreshold(getDb(), parsed.data);
  } catch (error) {
    if (error instanceof ThresholdNotFoundError) {
      redirect(`${PATH}?error=notFound`);
    }
    throw error;
  }

  redirect(`${PATH}?saved=1`);
}
