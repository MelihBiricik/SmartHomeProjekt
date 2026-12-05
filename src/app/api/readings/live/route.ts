import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { getLiveReadings } from "@/lib/queries";
import { liveQuerySchema, searchParamsToObject } from "@/lib/schemas";
import { apiError, badRequest } from "@/lib/api-error";

export const dynamic = "force-dynamic";

export function GET(request: Request): NextResponse {
  try {
    const parsed = liveQuerySchema.safeParse(
      searchParamsToObject(new URL(request.url).searchParams),
    );
    if (!parsed.success) return badRequest(parsed.error);
    return NextResponse.json(getLiveReadings(getDb(), { ...parsed.data, now: Date.now() }));
  } catch (err) {
    return apiError(err);
  }
}
