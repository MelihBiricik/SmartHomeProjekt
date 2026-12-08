import { NextResponse } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import { getDb } from "@/db/client";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";
import { apiError, badRequest, badRequestCode } from "@/lib/api-error";
import { toCsv } from "@/lib/csv";
import {
  exportFilename,
  exportQuerySchema,
  getExportRows,
  resolveExportRange,
  roomExists,
} from "@/lib/readings-export";
import { searchParamsToObject } from "@/lib/schemas";
import { auth } from "@/auth";
import { MAX_EXPORT_ROWS } from "@/lib/readings-export";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const searchParams = url.searchParams;

    const parsed = exportQuerySchema.safeParse(searchParamsToObject(searchParams));
    if (!parsed.success) {
      return badRequest(parsed.error);
    }

    const session = await auth();
    if (!session)
      return NextResponse.json({ error: "Unauthorized", code: "unauthorized" }, { status: 401 });

    const range = resolveExportRange(parsed.data, Date.now());
    if (range === null) {
      return badRequestCode("invalid_input", "Invalid input");
    }

    const db = getDb();
    if (parsed.data.roomId !== undefined && !roomExists(db, parsed.data.roomId)) {
      return NextResponse.json({ error: "Not found", code: "room_not_found" }, { status: 404 });
    }

    const rows = getExportRows(db, { roomId: parsed.data.roomId, ...range });

    if (rows.length > MAX_EXPORT_ROWS) {
      return badRequestCode("export_too_large", "Export too large");
    }

    const locale = await getLocale();
    const t = await getTranslations("Export");
    const headers = {
      time: t("time"),
      room: t("room"),
      sensor: t("sensor"),
      temperature: t("temperature"),
      humidity: t("humidity"),
      pressure: t("pressure"),
    };

    const csv = toCsv(rows, { locale: isLocale(locale) ? locale : DEFAULT_LOCALE, headers });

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
