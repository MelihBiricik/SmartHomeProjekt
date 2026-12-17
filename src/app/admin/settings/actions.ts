"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { settingsSchema, updateSettings } from "@/lib/settings";
import { requireAdmin } from "@/lib/require-admin";

export async function saveSettings(formData: FormData): Promise<void> {
  await requireAdmin();

  const parsed = settingsSchema.safeParse({
    dataSource: formData.get("dataSource"),
    simulatorIntervalSeconds: formData.get("simulatorIntervalSeconds"),
    offlineTimeoutMinutes: formData.get("offlineTimeoutMinutes"),
  });

  if (!parsed.success) {
    const path = parsed.error.issues[0]?.path[0];
    const errorParam =
      path === "dataSource"
        ? "dataSource"
        : path === "offlineTimeoutMinutes"
          ? "offline"
          : "interval";
    redirect(`/admin/settings?error=${errorParam}`);
  }

  updateSettings(getDb(), parsed.data);

  redirect("/admin/settings?saved=1");
}
