import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { listSensors } from "@/lib/queries";
import { apiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

export function GET(): NextResponse {
  try {
    return NextResponse.json(listSensors(getDb()));
  } catch (err) {
    return apiError(err);
  }
}
