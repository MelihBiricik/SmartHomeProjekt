"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { ORDER_STATUSES } from "@/db/schema";
import {
  InvalidStatusTransitionError,
  OrderNotFoundError,
  adminOrdersQuerySchema,
  buildOrdersHref,
  changeOrderStatus,
} from "@/lib/admin-orders";
import { requireAdmin } from "@/lib/require-admin";
import {
  roomNameSchema,
  idSchema,
  createRoom,
  renameRoom,
  deleteRoom,
  RoomNotFoundError,
  RoomExistsError,
} from "@/lib/admin-rooms";
import {
  sensorInputSchema,
  assignSensorRoom,
  createSensor,
  SensorNotFoundError,
} from "@/lib/admin-sensors";

const ROOMS_PATH = "/admin/rooms";
const SENSORS_PATH = "/admin/sensors";

// Maps typed lib errors to an error code on the page; unknown errors are rethrown.
function failWith(path: string, error: unknown): never {
  if (error instanceof RoomExistsError) {
    redirect(`${path}?error=exists`);
  }
  if (error instanceof RoomNotFoundError || error instanceof SensorNotFoundError) {
    redirect(`${path}?error=notFound`);
  }
  throw error;
}

// Empty form fields count as "not given".
function field(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  return typeof value === "string" && value !== "" ? value : undefined;
}

export async function createRoomAction(formData: FormData): Promise<void> {
  await requireAdmin();

  const name = roomNameSchema.safeParse(formData.get("name"));
  if (!name.success) {
    redirect(`${ROOMS_PATH}?error=invalid`);
  }

  try {
    createRoom(getDb(), name.data);
  } catch (error) {
    failWith(ROOMS_PATH, error);
  }
  redirect(`${ROOMS_PATH}?saved=1`);
}

export async function renameRoomAction(formData: FormData): Promise<void> {
  await requireAdmin();

  const id = idSchema.safeParse(formData.get("id"));
  const name = roomNameSchema.safeParse(formData.get("name"));
  if (!id.success || !name.success) {
    redirect(`${ROOMS_PATH}?error=invalid`);
  }

  try {
    renameRoom(getDb(), id.data, name.data);
  } catch (error) {
    failWith(ROOMS_PATH, error);
  }
  redirect(`${ROOMS_PATH}?saved=1`);
}

export async function deleteRoomAction(formData: FormData): Promise<void> {
  await requireAdmin();

  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) {
    redirect(`${ROOMS_PATH}?error=invalid`);
  }
  if (formData.get("confirm") !== "on") {
    redirect(`${ROOMS_PATH}?error=confirm`);
  }

  try {
    deleteRoom(getDb(), id.data);
  } catch (error) {
    failWith(ROOMS_PATH, error);
  }
  redirect(`${ROOMS_PATH}?saved=1`);
}

export async function createSensorAction(formData: FormData): Promise<void> {
  await requireAdmin();

  const input = sensorInputSchema.safeParse({
    name: field(formData, "name"),
    type: field(formData, "type"),
    roomId: field(formData, "roomId") ?? null,
  });
  if (!input.success) {
    redirect(`${SENSORS_PATH}?error=invalid`);
  }

  try {
    createSensor(getDb(), input.data);
  } catch (error) {
    failWith(SENSORS_PATH, error);
  }
  redirect(`${SENSORS_PATH}?saved=1`);
}

export async function assignSensorRoomAction(formData: FormData): Promise<void> {
  await requireAdmin();

  const sensorId = idSchema.safeParse(formData.get("sensorId"));
  const roomId = idSchema.nullable().safeParse(field(formData, "roomId") ?? null);
  if (!sensorId.success || !roomId.success) {
    redirect(`${SENSORS_PATH}?error=invalid`);
  }

  try {
    assignSensorRoom(getDb(), sensorId.data, roomId.data);
  } catch (error) {
    failWith(SENSORS_PATH, error);
  }
  redirect(`${SENSORS_PATH}?saved=1`);
}

const changeOrderStatusSchema = z.object({
  orderId: z.coerce.number().int().positive(),
  status: z.enum(ORDER_STATUSES),
});

export async function changeOrderStatusAction(formData: FormData): Promise<void> {
  await requireAdmin();

  // Keeps the list's filter and page; junk values fall back to the defaults.
  const list = adminOrdersQuerySchema.parse({
    status: formData.get("filter") ?? undefined,
    page: formData.get("page") ?? undefined,
  });
  const input = changeOrderStatusSchema.safeParse({
    orderId: formData.get("orderId"),
    status: formData.get("status"),
  });
  if (!input.success) {
    redirect(buildOrdersHref({ ...list, error: "invalid" }));
  }

  try {
    changeOrderStatus(getDb(), input.data.orderId, input.data.status);
  } catch (error) {
    if (error instanceof OrderNotFoundError) {
      redirect(buildOrdersHref({ ...list, error: "notFound" }));
    }
    if (error instanceof InvalidStatusTransitionError) {
      redirect(buildOrdersHref({ ...list, error: "transition" }));
    }
    throw error;
  }
  redirect(buildOrdersHref({ ...list, updated: input.data.orderId }));
}
