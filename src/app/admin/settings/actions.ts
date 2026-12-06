"use server";

import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { settingsSchema, updateSettings } from "@/lib/settings";

export async function saveSettings(formData: FormData): Promise<void> {
  const session = await auth();
  if (session?.user?.role !== "admin") {
    redirect("/login");
  }

  const parsed = settingsSchema.safeParse({
    dataSource: formData.get("dataSource"),
    simulatorIntervalSeconds: formData.get("simulatorIntervalSeconds"),
  });

  if (!parsed.success) {
    const path = parsed.error.issues[0]?.path[0];
    const errorParam = path === "dataSource" ? "dataSource" : "interval";
    redirect(`/admin/settings?error=${errorParam}`);
  }

  updateSettings(getDb(), parsed.data);

  redirect("/admin/settings?saved=1");
}
