import { describe, it, expect, beforeEach, vi } from "vitest";
import { auth } from "@/auth";
import { createDb } from "@/db/client";
import { rooms, thresholds } from "@/db/schema";
import { saveThresholdAction, deleteThresholdAction } from "./actions";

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

function asAdmin(): void {
  vi.mocked(auth).mockResolvedValue({ user: { id: "1", role: "admin" } } as never);
}

function asUser(): void {
  vi.mocked(auth).mockResolvedValue({ user: { id: "1", role: "user" } } as never);
}

function asGuest(): void {
  vi.mocked(auth).mockResolvedValue(null as never);
}

describe("threshold actions", () => {
  let db: ReturnType<typeof createDb>;

  beforeEach(() => {
    db = createDb(":memory:");
    holder.db = db;
    vi.mocked(auth).mockReset();
  });

  describe("non-admin access", () => {
    it("rejects non-admin for save with guest auth", async () => {
      asGuest();
      const formData = form({ metric: "temperature", min: "5", max: "30" });
      await expect(saveThresholdAction(formData)).rejects.toThrow("REDIRECT:/login");
      const rows = db.select().from(thresholds).all();
      expect(rows).toHaveLength(0);
    });

    it("rejects non-admin for save with user auth", async () => {
      asUser();
      const formData = form({ metric: "temperature", min: "5", max: "30" });
      await expect(saveThresholdAction(formData)).rejects.toThrow("REDIRECT:/login");
      const rows = db.select().from(thresholds).all();
      expect(rows).toHaveLength(0);
    });

    it("rejects non-admin for delete with guest auth", async () => {
      asGuest();
      const formData = form({ id: "1", confirm: "on" });
      await expect(deleteThresholdAction(formData)).rejects.toThrow("REDIRECT:/login");
      const rows = db.select().from(thresholds).all();
      expect(rows).toHaveLength(0);
    });

    it("rejects non-admin for delete with user auth", async () => {
      asUser();
      const formData = form({ id: "1", confirm: "on" });
      await expect(deleteThresholdAction(formData)).rejects.toThrow("REDIRECT:/login");
      const rows = db.select().from(thresholds).all();
      expect(rows).toHaveLength(0);
    });
  });

  describe("save threshold", () => {
    it("rejects REDIRECT:/admin/thresholds?saved=1 for global threshold", async () => {
      asAdmin();
      const formData = form({ metric: "temperature", min: "5", max: "30" });
      await expect(saveThresholdAction(formData)).rejects.toThrow(
        "REDIRECT:/admin/thresholds?saved=1",
      );
      const rows = db.select().from(thresholds).all();
      expect(rows).toHaveLength(1);
      expect(rows[0]?.roomId).toBeNull();
      expect(rows[0]?.metric).toBe("temperature");
      expect(rows[0]?.min).toBe(5);
      expect(rows[0]?.max).toBe(30);
    });

    it("creates room row for save with room id", async () => {
      asAdmin();
      const roomId = db.insert(rooms).values({ name: "R" }).returning().get().id;
      const formData = form({ roomId: String(roomId), metric: "temperature", min: "5", max: "30" });
      await expect(saveThresholdAction(formData)).rejects.toThrow(
        "REDIRECT:/admin/thresholds?saved=1",
      );
      const rows = db.select().from(thresholds).all();
      expect(rows).toHaveLength(1);
      expect(rows[0]?.roomId).toBe(roomId);
      expect(rows[0]?.metric).toBe("temperature");
      expect(rows[0]?.min).toBe(5);
      expect(rows[0]?.max).toBe(30);
      const roomRows = db.select().from(rooms).all();
      expect(roomRows).toHaveLength(1);
      expect(roomRows[0]?.id).toBe(roomId);
    });

    it("updates existing row for same room and metric", async () => {
      asAdmin();
      const roomId = db.insert(rooms).values({ name: "R" }).returning().get().id;
      const formData = form({ roomId: String(roomId), metric: "temperature", min: "5", max: "30" });
      await expect(saveThresholdAction(formData)).rejects.toThrow(
        "REDIRECT:/admin/thresholds?saved=1",
      );
      const rows = db.select().from(thresholds).all();
      expect(rows).toHaveLength(1);
      const id1 = rows[0]?.id;
      const formData2 = form({
        id: String(id1!),
        roomId: String(roomId),
        metric: "temperature",
        min: "10",
        max: "50",
      });
      await expect(saveThresholdAction(formData2)).rejects.toThrow(
        "REDIRECT:/admin/thresholds?saved=1",
      );
      const rows2 = db.select().from(thresholds).all();
      expect(rows2).toHaveLength(1);
      expect(rows2[0]?.id).toBe(id1);
      expect(rows2[0]?.min).toBe(10);
      expect(rows2[0]?.max).toBe(50);
    });

    it("returns ?error=invalid for empty min and max", async () => {
      asAdmin();
      const formData = form({ metric: "temperature", min: "", max: "" });
      await expect(saveThresholdAction(formData)).rejects.toThrow(
        "REDIRECT:/admin/thresholds?error=invalid",
      );
      const rows = db.select().from(thresholds).all();
      expect(rows).toHaveLength(0);
    });

    it("returns ?error=invalid for min > max", async () => {
      asAdmin();
      const formData = form({ metric: "temperature", min: "50", max: "10" });
      await expect(saveThresholdAction(formData)).rejects.toThrow(
        "REDIRECT:/admin/thresholds?error=invalid",
      );
      const rows = db.select().from(thresholds).all();
      expect(rows).toHaveLength(0);
    });

    it("returns ?error=invalid for temperature min too high", async () => {
      asAdmin();
      const formData = form({ metric: "temperature", min: "500", max: "100" });
      await expect(saveThresholdAction(formData)).rejects.toThrow(
        "REDIRECT:/admin/thresholds?error=invalid",
      );
      const rows = db.select().from(thresholds).all();
      expect(rows).toHaveLength(0);
    });

    it("returns ?error=notFound for invalid room id", async () => {
      asAdmin();
      const formData = form({ roomId: "999", metric: "temperature", min: "5", max: "30" });
      await expect(saveThresholdAction(formData)).rejects.toThrow(
        "REDIRECT:/admin/thresholds?error=notFound",
      );
      const rows = db.select().from(thresholds).all();
      expect(rows).toHaveLength(0);
    });
  });

  describe("delete threshold", () => {
    it("removes row when confirm is on", async () => {
      asAdmin();
      const roomId = db.insert(rooms).values({ name: "R" }).returning().get().id;
      db.insert(thresholds)
        .values({ roomId, metric: "temperature", min: 0, max: 100 })
        .returning()
        .get();
      const rowsBefore = db.select().from(thresholds).all();
      expect(rowsBefore).toHaveLength(1);
      const formData = form({ id: String(rowsBefore[0]?.id), confirm: "on" });
      await expect(deleteThresholdAction(formData)).rejects.toThrow(
        "REDIRECT:/admin/thresholds?saved=1",
      );
      const rowsAfter = db.select().from(thresholds).all();
      expect(rowsAfter).toHaveLength(0);
    });

    it("does not remove row when confirm is off", async () => {
      asAdmin();
      const roomId = db.insert(rooms).values({ name: "R" }).returning().get().id;
      db.insert(thresholds)
        .values({ roomId, metric: "temperature", min: 0, max: 100 })
        .returning()
        .get();
      const rowsBefore = db.select().from(thresholds).all();
      expect(rowsBefore).toHaveLength(1);
      const formData = form({ id: String(rowsBefore[0]?.id), confirm: "off" });
      await expect(deleteThresholdAction(formData)).rejects.toThrow(
        "REDIRECT:/admin/thresholds?error=confirm",
      );
      const rowsAfter = db.select().from(thresholds).all();
      expect(rowsAfter).toHaveLength(1);
    });

    it("returns ?error=invalid for non-numeric id", async () => {
      asAdmin();
      const formData = form({ id: "abc", confirm: "on" });
      await expect(deleteThresholdAction(formData)).rejects.toThrow(
        "REDIRECT:/admin/thresholds?error=invalid",
      );
      const rows = db.select().from(thresholds).all();
      expect(rows).toHaveLength(0);
    });

    it("returns ?error=notFound for non-existent id", async () => {
      asAdmin();
      const formData = form({ id: "999", confirm: "on" });
      await expect(deleteThresholdAction(formData)).rejects.toThrow(
        "REDIRECT:/admin/thresholds?error=notFound",
      );
      const rows = db.select().from(thresholds).all();
      expect(rows).toHaveLength(0);
    });
  });
});
