import type { Locale } from "@/i18n/config";
import { TIME_ZONE } from "@/lib/format";
import { METRIC_DIGITS, type Metric } from "@/lib/metrics";

export type CsvRow = {
  ts: number;
  roomName: string | null;
  sensorName: string;
  temperature: number | null;
  humidity: number | null;
  pressure: number | null;
};

export type CsvHeaders = {
  time: string;
  room: string;
  sensor: string;
  temperature: string;
  humidity: string;
  pressure: string;
};

export type CsvOptions = {
  locale: Locale;
  headers: CsvHeaders;
};

const SEPARATORS: Record<Locale, string> = {
  de: ";",
  en: ",",
};

const BOM = "\uFEFF";
const LINE_END = "\r\n";
const FORMULA_PREFIXES = ["=", "+", "-", "@", "\t", "\r"];

/** Formats epoch ms as "YYYY-MM-DD HH:mm:ss" in Europe/Berlin. */
export function formatCsvTimestamp(ts: number): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(ts);
  const p = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}

function formatMetric(value: number | null, metric: Metric, locale: Locale): string {
  if (value === null) return "";
  const text = value.toFixed(METRIC_DIGITS[metric]);
  return locale === "de" ? text.replace(".", ",") : text;
}

/** Prefixes a quote so spreadsheets do not run text that looks like a formula. */
function guardText(text: string): string {
  return FORMULA_PREFIXES.some((prefix) => text.startsWith(prefix)) ? `'${text}` : text;
}

/** RFC 4180: quote cells with the separator, a quote, CR or LF; double inner quotes. */
function quoteCell(cell: string, separator: string): string {
  const needsQuotes = [separator, '"', "\r", "\n"].some((char) => cell.includes(char));
  return needsQuotes ? `"${cell.replaceAll('"', '""')}"` : cell;
}

function toLine(cells: string[], separator: string): string {
  return cells.map((cell) => quoteCell(cell, separator)).join(separator) + LINE_END;
}

/** Builds the CSV text (UTF-8 BOM, CRLF) with locale specific separator and decimals. */
export function toCsv(rows: CsvRow[], options: CsvOptions): string {
  const { locale, headers } = options;
  const separator = SEPARATORS[locale];
  const headerLine = toLine(
    [
      headers.time,
      headers.room,
      headers.sensor,
      headers.temperature,
      headers.humidity,
      headers.pressure,
    ],
    separator,
  );
  const lines = rows.map((row) =>
    toLine(
      [
        formatCsvTimestamp(row.ts),
        guardText(row.roomName ?? ""),
        guardText(row.sensorName),
        formatMetric(row.temperature, "temperature", locale),
        formatMetric(row.humidity, "humidity", locale),
        formatMetric(row.pressure, "pressure", locale),
      ],
      separator,
    ),
  );
  return BOM + headerLine + lines.join("");
}
