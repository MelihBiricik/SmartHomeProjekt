import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { alertsQuerySchema, countOpenAlerts, listAlerts } from "@/lib/alerts";
import { searchParamsToObject } from "@/lib/schemas";
import { apiError, badRequest } from "@/lib/api-error";

export const dynamic = "force-dynamic";

export function GET(request: Request): NextResponse {
  try {
    const parsed = alertsQuerySchema.safeParse(
      searchParamsToObject(new URL(request.url).searchParams),
    );
    if (!parsed.success) return badRequest(parsed.error);
    const db = getDb();
    return NextResponse.json({
      alerts: listAlerts(db, parsed.data),
      openCount: countOpenAlerts(db),
    });
  } catch (err) {
    return apiError(err);
  }
}
