import { describe, it, expect, beforeEach, vi } from "vitest";
import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { createDb } from "@/db/client";
import { rooms, sensors, alerts } from "@/db/schema";
import { acknowledgeAlertAction } from "./actions";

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

function form(entries: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) {
    data.set(key, value);
  }
  return data;
}

function asRole(role: "admin" | "user"): void {
  vi.mocked(auth).mockResolvedValue({ user: { id: "1", role } } as never);
}

describe("acknowledgeAlertAction", () => {
  let db: ReturnType<typeof createDb>;
  let alertId: number;

  const acknowledgedAt = () =>
    db.select().from(alerts).where(eq(alerts.id, alertId)).get()?.acknowledgedAt;

  beforeEach(() => {
    db = createDb(":memory:");
    holder.db = db;
    vi.mocked(auth).mockReset();
    const roomId = db.insert(rooms).values({ name: "R" }).returning().get().id;
    const sensorId = db.insert(sensors).values({ name: "S", roomId }).returning().get().id;
    alertId = db
      .insert(alerts)
      .values({ sensorId, metric: "temperature", value: 25, min: 10, max: 20, ts: 1000 })
      .returning()
      .get().id;
  });

  it("redirects a guest to login and keeps the alert open", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    await expect(acknowledgeAlertAction(form({ id: String(alertId) }))).rejects.toThrow(
      "REDIRECT:/login",
    );
    expect(acknowledgedAt()).toBeNull();
  });

  it.each(["user", "admin"] as const)("acknowledges with a %s session", async (role) => {
    asRole(role);
    await expect(acknowledgeAlertAction(form({ id: String(alertId) }))).rejects.toThrow(
      "REDIRECT:/alerts?acknowledged=1",
    );
    expect(typeof acknowledgedAt()).toBe("number");
  });

  it("redirects with notFound for an unknown id", async () => {
    asRole("user");
    await expect(acknowledgeAlertAction(form({ id: "999" }))).rejects.toThrow(
      "REDIRECT:/alerts?error=notFound",
    );
  });

  it.each<Record<string, string>>([{ id: "abc" }, {}])(
    "redirects with invalid for %j",
    async (entries) => {
      asRole("user");
      await expect(acknowledgeAlertAction(form(entries))).rejects.toThrow(
        "REDIRECT:/alerts?error=invalid",
      );
      expect(acknowledgedAt()).toBeNull();
    },
  );

  it("keeps the original acknowledgedAt of an acknowledged alert", async () => {
    db.update(alerts).set({ acknowledgedAt: 1500 }).where(eq(alerts.id, alertId)).run();
    asRole("user");
    await expect(acknowledgeAlertAction(form({ id: String(alertId) }))).rejects.toThrow(
      "REDIRECT:/alerts?acknowledged=1",
    );
    expect(acknowledgedAt()).toBe(1500);
  });
});
