// API-Tests ohne echte Datenbank: erstelleApp() bekommt einen Fake-Pool,
// der jede Abfrage (SQL + Parameter) mitschreibt.
import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { erstelleApp } from "../app.js";

function fakePool(zeilen = []) {
  return { query: vi.fn().mockResolvedValue([zeilen]) };
}

function kaputterPool() {
  const fehler = Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });
  return { query: vi.fn().mockRejectedValue(fehler) };
}

describe("GET /api/status", () => {
  it("meldet db ok, wenn die Abfrage klappt", async () => {
    const res = await request(erstelleApp(fakePool())).get("/api/status");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ db: "ok" });
  });

  it("meldet offline mit Fehlercode, wenn die DB nicht erreichbar ist", async () => {
    const res = await request(erstelleApp(kaputterPool())).get("/api/status");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ db: "offline", details: "ECONNREFUSED" });
  });
});

describe("GET /api/raeume", () => {
  it("gibt die Zeilen der Datenbank als JSON zurueck", async () => {
    const zeilen = [{ RaumID: 1, Name: "Bad", AnzahlSensoren: 1 }];
    const res = await request(erstelleApp(fakePool(zeilen))).get("/api/raeume");
    expect(res.status).toBe(200);
    expect(res.body).toEqual(zeilen);
  });

  it("liefert 500 mit einheitlicher Fehlermeldung bei DB-Fehler", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await request(erstelleApp(kaputterPool())).get("/api/raeume");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Datenbank nicht erreichbar", details: "ECONNREFUSED" });
  });
});

describe("GET /api/messwerte/live", () => {
  let pool;
  beforeEach(() => {
    pool = fakePool();
  });

  it("nutzt Standardwerte: 60 Minuten, Limit 3000, kein Raumfilter", async () => {
    await request(erstelleApp(pool)).get("/api/messwerte/live");
    const [sql, params] = pool.query.mock.calls[0];
    expect(params).toEqual([60, 3000]);
    expect(sql).not.toContain("s.RaumID = ?");
  });

  it("begrenzt minuten auf 5 bis 1440 und limit auf 10000", async () => {
    await request(erstelleApp(pool)).get("/api/messwerte/live?minuten=1&limit=99999");
    await request(erstelleApp(pool)).get("/api/messwerte/live?minuten=99999");
    expect(pool.query.mock.calls[0][1]).toEqual([5, 10000]);
    expect(pool.query.mock.calls[1][1]).toEqual([1440, 3000]);
  });

  it("filtert nach Raum ueber einen Parameter, nicht per String-Verkettung", async () => {
    await request(erstelleApp(pool)).get("/api/messwerte/live?raumId=2");
    const [sql, params] = pool.query.mock.calls[0];
    expect(sql).toContain("s.RaumID = ?");
    expect(params).toEqual([60, 2, 3000]);
  });

  it("ignoriert eine ungueltige raumId (SQL-Injection-Versuch)", async () => {
    await request(erstelleApp(pool)).get("/api/messwerte/live?raumId=1%20OR%201=1");
    const [sql, params] = pool.query.mock.calls[0];
    expect(sql).not.toContain("OR 1=1");
    expect(params).toEqual([60, 1, 3000]);
  });
});

describe("GET /api/messwerte", () => {
  it("nutzt 24 Stunden und 15-Minuten-Buckets als Standard", async () => {
    const pool = fakePool();
    await request(erstelleApp(pool)).get("/api/messwerte");
    expect(pool.query.mock.calls[0][1]).toEqual([24, 900, 1000]);
  });

  it("begrenzt stunden auf 90 Tage und waehlt groessere Buckets", async () => {
    const pool = fakePool();
    await request(erstelleApp(pool)).get("/api/messwerte?stunden=999999&raumId=3&limit=99999");
    const [stunden, raumId, bucket, limit] = pool.query.mock.calls[0][1];
    expect(stunden).toBe(2160);
    expect(raumId).toBe(3);
    expect(bucket % 900).toBe(0);
    expect((stunden * 3600) / bucket).toBeLessThanOrEqual(400);
    expect(limit).toBe(5000);
  });
});

describe("GET /api/statistik", () => {
  it("gibt nur die erste Zeile zurueck", async () => {
    const zeile = { TempMin: 18, TempMax: 24, Anzahl: 10 };
    const res = await request(erstelleApp(fakePool([zeile]))).get("/api/statistik?raumId=1");
    expect(res.body).toEqual(zeile);
  });
});

describe("Statische Seiten", () => {
  it.each(["/", "/shop.html", "/dashboard.html", "/live.html"])("liefert %s aus", async (pfad) => {
    const res = await request(erstelleApp(fakePool())).get(pfad);
    expect(res.status).toBe(200);
    expect(res.type).toBe("text/html");
  });
});
