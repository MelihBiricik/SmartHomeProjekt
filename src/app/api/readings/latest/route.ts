import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { getLatestWithStatus } from "@/lib/sensor-health";
import { apiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

export function GET(): NextResponse {
  try {
    return NextResponse.json(getLatestWithStatus(getDb(), Date.now()));
  } catch (err) {
    return apiError(err);
  }
}
