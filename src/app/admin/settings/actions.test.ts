import { describe, it, expect, beforeEach, vi } from "vitest";
import { auth } from "@/auth";
import { createDb } from "@/db/client";
import {
  getSettings,
  DEFAULT_DATA_SOURCE,
  DEFAULT_SIMULATOR_INTERVAL_SECONDS,
  DEFAULT_OFFLINE_TIMEOUT_MINUTES,
} from "@/lib/settings";
import { saveSettings } from "./actions";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error("REDIRECT:" + url);
  },
}));

const holder = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("@/db/client", async (orig) => ({
  ...(await orig<typeof import("@/db/client")>()),
  getDb: () => holder.db,
}));

function form(dataSource: string, interval: string, offline = "30"): FormData {
  const data = new FormData();
  data.set("dataSource", dataSource);
  data.set("simulatorIntervalSeconds", interval);
  data.set("offlineTimeoutMinutes", offline);
  return data;
}

function asAdmin(): void {
  vi.mocked(auth).mockResolvedValue({ user: { id: "1", role: "admin" } } as never);
}

describe("saveSettings", () => {
  let db: ReturnType<typeof createDb>;

  beforeEach(() => {
    db = createDb(":memory:");
    holder.db = db;
    vi.mocked(auth).mockReset();
  });

  function expectUnchanged(): void {
    expect(getSettings(db)).toEqual({
      dataSource: DEFAULT_DATA_SOURCE,
      simulatorIntervalSeconds: DEFAULT_SIMULATOR_INTERVAL_SECONDS,
      offlineTimeoutMinutes: DEFAULT_OFFLINE_TIMEOUT_MINUTES,
    });
  }

  it("rejects a missing session", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    await expect(saveSettings(form("simulator", "30"))).rejects.toThrow("REDIRECT:/login");
    expectUnchanged();
  });

  it("rejects a non-admin session", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "2", role: "user" } } as never);
    await expect(saveSettings(form("simulator", "30"))).rejects.toThrow("REDIRECT:/login");
    expectUnchanged();
  });

  it("saves valid settings for an admin", async () => {
    asAdmin();
    await expect(saveSettings(form("simulator", "30"))).rejects.toThrow(
      "REDIRECT:/admin/settings?saved=1",
    );
    expect(getSettings(db)).toEqual({
      dataSource: "simulator",
      simulatorIntervalSeconds: 30,
      offlineTimeoutMinutes: 30,
    });
  });

  it.each(["4", "301", "abc"])("rejects interval %s", async (interval) => {
    asAdmin();
    await expect(saveSettings(form("both", interval))).rejects.toThrow(
      "REDIRECT:/admin/settings?error=interval",
    );
    expectUnchanged();
  });

  it("rejects an unknown data source", async () => {
    asAdmin();
    await expect(saveSettings(form("bogus", "30"))).rejects.toThrow(
      "REDIRECT:/admin/settings?error=dataSource",
    );
    expectUnchanged();
  });

  it.each(["0", "1441", "abc"])("rejects offline timeout %s", async (offline) => {
    asAdmin();
    await expect(saveSettings(form("both", "30", offline))).rejects.toThrow(
      "REDIRECT:/admin/settings?error=offline",
    );
    expectUnchanged();
  });
});
