"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { idSchema } from "@/lib/admin-rooms";
import { acknowledgeAlert, AlertNotFoundError } from "@/lib/alerts";
import { auth } from "@/auth";

const PATH = "/alerts";

export async function acknowledgeAlertAction(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const parsed = idSchema.safeParse(formData.get("id"));

  if (!parsed.success) {
    redirect(`${PATH}?error=invalid`);
  }

  try {
    acknowledgeAlert(getDb(), parsed.data, Date.now());
  } catch (error) {
    if (error instanceof AlertNotFoundError) {
      redirect(`${PATH}?error=notFound`);
    }
    throw error;
  }

  redirect(`${PATH}?acknowledged=1`);
}
