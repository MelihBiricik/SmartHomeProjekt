import { NextResponse } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import { getDb } from "@/db/client";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";
import { apiError, badRequest } from "@/lib/api-error";
import { toCsv } from "@/lib/csv";
import {
  exportFilename,
  exportQuerySchema,
  getExportRows,
  resolveExportRange,
  roomExists,
} from "@/lib/readings-export";
import { searchParamsToObject } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const searchParams = url.searchParams;

    const parsed = exportQuerySchema.safeParse(searchParamsToObject(searchParams));
    if (!parsed.success) {
      return badRequest(parsed.error);
    }

    const range = resolveExportRange(parsed.data, Date.now());
    if (range === null) {
      return NextResponse.json({ error: "Invalid input", code: "invalid_input" }, { status: 400 });
    }

    const db = getDb();
    if (parsed.data.roomId !== undefined && !roomExists(db, parsed.data.roomId)) {
      return NextResponse.json({ error: "Not found", code: "room_not_found" }, { status: 404 });
    }

    const rows = getExportRows(db, { roomId: parsed.data.roomId, ...range });

    const locale = await getLocale();
    const safeLocale = isLocale(locale) ? locale : DEFAULT_LOCALE;
    const t = await getTranslations("Export");
    const headers = {
      time: t("time"),
      room: t("room"),
      sensor: t("sensor"),
      temperature: t("temperature"),
      humidity: t("humidity"),
      pressure: t("pressure"),
    };

    const csv = toCsv(rows, { locale: safeLocale, headers });

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${exportFilename(parsed.data.roomId, range)}"`,
      },
    });
  } catch (err) {
    return apiError(err);
  }
}
