import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { getHistory } from "@/lib/queries";
import { historyQuerySchema, searchParamsToObject } from "@/lib/schemas";
import { apiError, badRequest } from "@/lib/api-error";

export const dynamic = "force-dynamic";

export function GET(request: Request): NextResponse {
  try {
    const parsed = historyQuerySchema.safeParse(
      searchParamsToObject(new URL(request.url).searchParams),
    );
    if (!parsed.success) {
      return badRequest(parsed.error);
    }
    return NextResponse.json(getHistory(getDb(), { ...parsed.data, now: Date.now() }));
  } catch (err) {
    return apiError(err);
  }
}
