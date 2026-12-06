"use server";

import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { settingsSchema, updateSettings } from "@/lib/settings";

export async function saveSettings(formData: FormData): Promise<void> {
  // Step 1: Authenticate and authorize the user
  const session = await auth();
  if (session?.user?.role !== "admin") {
    redirect("/login");
  }

  // Step 2: Validate the form data
  const parsed = settingsSchema.safeParse({
    dataSource: formData.get("dataSource"),
    simulatorIntervalSeconds: formData.get("simulatorIntervalSeconds"),
  });

  if (!parsed.success) {
    // Get the first error path
    const path = parsed.error.issues[0]?.path[0];
    // Redirect back to settings with the error query parameter
    // If the error is about dataSource, use 'dataSource', otherwise use 'interval'
    const errorParam = path === "dataSource" ? "dataSource" : "interval";
    redirect(`/admin/settings?error=${errorParam}`);
  }

  // Step 3: Update the settings in the database
  updateSettings(getDb(), parsed.data);

  // Redirect back to settings with a success indicator
  redirect("/admin/settings?saved=1");
}
