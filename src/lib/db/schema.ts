import {
  boolean, doublePrecision, integer, jsonb, pgTable,
  primaryKey, real, text, timestamp, uuid,
} from "drizzle-orm/pg-core";

export const restaurants = pgTable("restaurants", {
  id: text("id").primaryKey(), // R001..R120, kept from the dataset
  name: text("name").notNull(),
  city: text("city").notNull(),
  cuisine: text("cuisine").notNull(),
  description: text("description").notNull(), // untrusted: never send to the model
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  rating: real("rating").notNull(),
  openHours: text("open_hours").notNull(),
  isOpen: boolean("is_open").notNull(),
  priceBand: integer("price_band").notNull(),
});

export const dishes = pgTable("dishes", {
  id: text("id").primaryKey(), // D0001..D3000
  restaurantId: text("restaurant_id").notNull().references(() => restaurants.id),
  name: text("name").notNull(),
  vegType: text("veg_type", { enum: ["veg", "egg", "nonveg"] }).notNull(),
  jainFriendly: boolean("jain_friendly").notNull(),
  spiceLevel: integer("spice_level").notNull(),
  allergens: text("allergens").array().notNull(),
  price: integer("price").notNull(), // rupees
  prepMinutes: integer("prep_minutes").notNull(),
  rating: real("rating").notNull(),
});

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").unique(), // empty for eval test users
  passwordHash: text("password_hash"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const profiles = pgTable("profiles", {
  userId: uuid("user_id").primaryKey().references(() => users.id),
  diet: text("diet", { enum: ["veg", "jain", "eggetarian", "nonveg"] }).notNull(),
  allergens: text("allergens").array().notNull(),
  city: text("city").notNull(),
  address: text("address").notNull(),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  budget: integer("budget").notNull().default(500),
});

export const apiTokens = pgTable("api_tokens", {
  tokenHash: text("token_hash").primaryKey(), // SHA-256, never the raw token
  userId: uuid("user_id").notNull().references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const carts = pgTable("carts", {
  userId: uuid("user_id").primaryKey().references(() => users.id), // one cart per user
  restaurantId: text("restaurant_id").notNull().references(() => restaurants.id),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const cartItems = pgTable("cart_items", {
  userId: uuid("user_id").notNull().references(() => carts.userId, { onDelete: "cascade" }),
  dishId: text("dish_id").notNull().references(() => dishes.id),
  quantity: integer("quantity").notNull(),
}, (t) => [primaryKey({ columns: [t.userId, t.dishId] })]);

export const confirmations = pgTable("confirmations", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id),
  cartHash: text("cart_hash").notNull(),
  total: integer("total").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
});

export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id),
  restaurantId: text("restaurant_id").notNull().references(() => restaurants.id),
  confirmationId: uuid("confirmation_id").notNull().unique().references(() => confirmations.id),
  items: jsonb("items").$type<{ dishId: string; name: string; quantity: number; price: number }[]>().notNull(),
  total: integer("total").notNull(),
  etaMinutes: integer("eta_minutes").notNull(),
  placedAt: timestamp("placed_at", { withTimezone: true }).notNull().defaultNow(),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
});
export type Profile = typeof profiles.$inferSelect;

// Group orders: one host, one restaurant, everyone adds dishes under their own account.
export const groupOrders = pgTable("group_orders", {
  code: text("code").primaryKey(), // random, shared as a link
  hostId: uuid("host_id").notNull().references(() => users.id),
  restaurantId: text("restaurant_id").notNull().references(() => restaurants.id),
  orderId: uuid("order_id").references(() => orders.id), // set once, when the host places it
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const groupItems = pgTable("group_items", {
  code: text("code").notNull().references(() => groupOrders.code, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id),
  dishId: text("dish_id").notNull().references(() => dishes.id),
  quantity: integer("quantity").notNull(),
}, (t) => [primaryKey({ columns: [t.code, t.userId, t.dishId] })]);
