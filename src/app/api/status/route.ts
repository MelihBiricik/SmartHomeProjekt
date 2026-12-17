import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/db/client";

export const dynamic = "force-dynamic";

export function GET(): NextResponse {
  try {
    getDb().run(sql`select 1`);
    return NextResponse.json({ db: "ok" });
  } catch (error) {
    console.error("Database connection failed:", error);
    return NextResponse.json({ db: "offline" });
  }
}
