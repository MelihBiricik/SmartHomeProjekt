import { describe, it, expect, beforeEach, vi } from "vitest";
import { createDb, type Db } from "@/db/client";
import { MAX_EXPORT_ROWS } from "@/lib/readings-export";
import { rooms, sensors, readings } from "@/db/schema";
import de from "../../../../../messages/de.json";
import en from "../../../../../messages/en.json";

const holder = vi.hoisted(() => ({
  db: undefined as unknown,
  locale: "de",
  session: { user: { role: "admin" } } as { user: { role: string } } | null,
}));

vi.mock("@/auth", () => ({ auth: async () => holder.session }));

vi.mock("@/db/client", async (orig) => ({
  ...(await orig<typeof import("@/db/client")>()),
  getDb: () => holder.db,
}));

vi.mock("next-intl/server", () => ({
  getLocale: async () => holder.locale,
  getTranslations: async (ns: string) => (key: string) =>
    ((holder.locale === "de" ? de : en) as unknown as Record<string, Record<string, string>>)[ns]![
      key
    ],
}));

import { GET } from "./route";

beforeEach(() => {
  const db = createDb(":memory:");
  holder.db = db;
  holder.locale = "de";
  holder.session = { user: { role: "admin" } };

  db.insert(rooms)
    .values([
      { id: 1, name: "Living" },
      { id: 2, name: "Empty" },
    ])
    .run();

  db.insert(sensors)
    .values([{ id: 1, name: "S1", roomId: 1 }])
    .run();

  const now = Date.now();
  db.insert(readings)
    .values([
      {
        id: 1,
        sensorId: 1,
        ts: now - 3600000,
        temperature: -5.2,
        humidity: 41.6,
        pressure: 1013.4,
      },
      { id: 2, sensorId: 1, ts: now - 7200000, temperature: 20, humidity: 50, pressure: 1000 },
      { id: 3, sensorId: 1, ts: now - 864000000, temperature: 0, humidity: 0, pressure: 0 },
    ])
    .run();
});

describe("GET /api/readings/export.csv", () => {
  it("(1) happy path de: status 200, Content-Type, Content-Disposition, BOM, semicolons, CRLF, header Zeit;Raum;Sensor, old reading excluded", async () => {
    const response = await GET(new Request("http://localhost/api/readings/export.csv"));
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/csv; charset=utf-8");
    const disposition = response.headers.get("Content-Disposition");
    expect(disposition).toMatch(
      /^attachment; filename="readings-all-\d{4}-\d{2}-\d{2}-\d{4}-\d{2}-\d{2}\.csv"$/,
    );
    const bytes = new Uint8Array(await response.clone().arrayBuffer());
    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    const body = await response.text();
    expect(body).toMatch(/-5,2;42;1013/);
    expect(body).toMatch(/\r\n/);
    expect(body).toContain("Zeit;Raum;Sensor");
    const lines = body.split(/\r\n/);
    expect(lines.length).toBe(4); // header + 2 readings + trailing empty
  });

  it("(2) en: locale en -> header Time,Room,Sensor and -5.2,42,1013", async () => {
    holder.locale = "en";
    const response = await GET(new Request("http://localhost/api/readings/export.csv"));
    const body = await response.text();
    expect(body).toContain("Time,Room,Sensor");
    expect(body).toContain("-5.2,42,1013");
  });

  it("(3) roomId=1 filename contains readings-1-, roomId=2 returns only header", async () => {
    const response1 = await GET(new Request("http://localhost/api/readings/export.csv?roomId=1"));
    expect(response1.headers.get("Content-Disposition")).toContain("readings-1-");
    expect((await response1.text()).split("\r\n")).toHaveLength(4);
    const response2 = await GET(new Request("http://localhost/api/readings/export.csv?roomId=2"));
    const body2 = await response2.text();
    const lines2 = body2.split(/\r\n/);
    expect(lines2.length).toBe(2); // only header + trailing empty
  });

  it("(4) explicit from/to range with only the older reading", async () => {
    const now = Date.now();
    const response = await GET(
      new Request(
        `http://localhost/api/readings/export.csv?from=${now - 8000000}&to=${now - 5000000}`,
      ),
    );
    const body = await response.text();
    expect(body).toContain("Zeit;Raum;Sensor");
    expect(body).toContain("20,0;50;1000");
    expect(body).not.toContain("-5,2");
    const lines = body.split(/\r\n/);
    expect(lines.length).toBe(3); // header + 1 reading
  });

  it("(5) clamp: from=0&to=<now> -> 200 and filename start date equals date 90 days before to", async () => {
    const to = Date.UTC(2026, 5, 15, 12);
    const response = await GET(
      new Request(`http://localhost/api/readings/export.csv?from=0&to=${to}`),
    );
    expect(response.status).toBe(200);
    const disposition = response.headers.get("Content-Disposition");
    const expectedStart = new Date(to - 90 * 86400000).toISOString().slice(0, 10);
    expect(disposition).toMatch(new RegExp(`readings-all-${expectedStart}`));
  });

  it('(6) from > to -> 400 body { error: "Invalid input", code: "invalid_input" }', async () => {
    const response = await GET(
      new Request("http://localhost/api/readings/export.csv?from=100&to=0"),
    );
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body).toEqual({ error: "Invalid input", code: "invalid_input" });
  });

  it("(7) non-numeric from=abc -> 400; roomId=0 -> 400", async () => {
    const response1 = await GET(new Request("http://localhost/api/readings/export.csv?from=abc"));
    expect(response1.status).toBe(400);
    const response2 = await GET(new Request("http://localhost/api/readings/export.csv?roomId=0"));
    expect(response2.status).toBe(400);
  });

  it('(8) unknown roomId=99 -> 404 body { error: "Not found", code: "room_not_found" }', async () => {
    const response = await GET(new Request("http://localhost/api/readings/export.csv?roomId=99"));
    expect(response.status).toBe(404);
    const body = await response.json();
    expect(body).toEqual({ error: "Not found", code: "room_not_found" });
  });

  it('(9) no session -> 401 body { error: "Unauthorized", code: "unauthorized" }', async () => {
    holder.session = null;
    const response = await GET(new Request("http://localhost/api/readings/export.csv"));
    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body).toEqual({ error: "Unauthorized", code: "unauthorized" });
  });

  it("(10) more than MAX_EXPORT_ROWS rows -> 400 export_too_large", async () => {
    const rowsToInsert = MAX_EXPORT_ROWS + 1;
    const ts = Date.now() - 1000;

    const chunkSize = 1000;
    for (let i = 0; i < rowsToInsert; i += chunkSize) {
      const chunk = Array.from({ length: Math.min(chunkSize, rowsToInsert - i) }, () => ({
        sensorId: 1,
        ts,
        temperature: 1,
        humidity: 1,
        pressure: 1,
      }));
      (holder.db as Db).insert(readings).values(chunk).run();
    }

    const response = await GET(new Request("http://localhost/api/readings/export.csv"));
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body).toEqual({ error: "Export too large", code: "export_too_large" });
  }, 60000);
});
