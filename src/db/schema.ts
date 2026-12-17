import { sql } from "drizzle-orm";
import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const METRICS = ["temperature", "humidity", "pressure"] as const;
export const ROLES = ["admin", "user"] as const;
export const ORDER_STATUSES = ["new", "paid", "shipped", "cancelled"] as const;

export const rooms = sqliteTable("rooms", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
});

export const sensors = sqliteTable("sensors", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  type: text("type").notNull().default("BME280"),
  roomId: integer("room_id").references(() => rooms.id, { onDelete: "set null" }),
  lastSeenAt: integer("last_seen_at"),
});

export const readings = sqliteTable(
  "readings",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sensorId: integer("sensor_id")
      .notNull()
      .references(() => sensors.id, { onDelete: "cascade" }),
    ts: integer("ts").notNull(),
    temperature: real("temperature"),
    humidity: real("humidity"),
    pressure: real("pressure"),
  },
  (t) => [index("readings_sensor_ts_idx").on(t.sensorId, t.ts)],
);

export const thresholds = sqliteTable(
  "thresholds",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    roomId: integer("room_id").references(() => rooms.id, { onDelete: "cascade" }),
    metric: text("metric", { enum: METRICS }).notNull(),
    min: real("min"),
    max: real("max"),
  },
  (t) => [
    uniqueIndex("thresholds_room_metric_idx").on(t.roomId, t.metric),
    uniqueIndex("thresholds_global_metric_idx")
      .on(t.metric)
      .where(sql`room_id IS NULL`),
  ],
);

export const alerts = sqliteTable(
  "alerts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sensorId: integer("sensor_id")
      .notNull()
      .references(() => sensors.id, { onDelete: "cascade" }),
    metric: text("metric", { enum: METRICS }).notNull(),
    value: real("value").notNull(),
    min: real("min"),
    max: real("max"),
    ts: integer("ts").notNull(),
    acknowledgedAt: integer("acknowledged_at"),
  },
  (t) => [index("alerts_ts_idx").on(t.ts)],
);

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ROLES }).notNull().default("user"),
  createdAt: integer("created_at").notNull(),
});

export const products = sqliteTable("products", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  nameDe: text("name_de").notNull(),
  nameEn: text("name_en").notNull(),
  descriptionDe: text("description_de").notNull(),
  descriptionEn: text("description_en").notNull(),
  priceCents: integer("price_cents").notNull(),
  image: text("image"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  tagDe: text("tag_de").notNull().default(""),
  tagEn: text("tag_en").notNull().default(""),
  includesDe: text("includes_de").notNull().default("[]"),
  includesEn: text("includes_en").notNull().default("[]"),
});

export const orders = sqliteTable("orders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email").notNull(),
  customerAddress: text("customer_address").notNull().default(""),
  status: text("status", { enum: ORDER_STATUSES }).notNull().default("new"),
  totalCents: integer("total_cents").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const orderItems = sqliteTable("order_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  productId: integer("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "restrict" }),
  quantity: integer("quantity").notNull(),
  unitPriceCents: integer("unit_price_cents").notNull(),
  productName: text("product_name").notNull().default(""),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export type Room = typeof rooms.$inferSelect;
export type NewRoom = typeof rooms.$inferInsert;
export type Sensor = typeof sensors.$inferSelect;
export type NewSensor = typeof sensors.$inferInsert;
export type Reading = typeof readings.$inferSelect;
export type NewReading = typeof readings.$inferInsert;
export type Threshold = typeof thresholds.$inferSelect;
export type NewThreshold = typeof thresholds.$inferInsert;
export type Alert = typeof alerts.$inferSelect;
export type NewAlert = typeof alerts.$inferInsert;
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
export type Order = typeof orders.$inferSelect;
export type NewOrder = typeof orders.$inferInsert;
export type OrderItem = typeof orderItems.$inferSelect;
export type NewOrderItem = typeof orderItems.$inferInsert;
export type Setting = typeof settings.$inferSelect;
export type NewSetting = typeof settings.$inferInsert;
