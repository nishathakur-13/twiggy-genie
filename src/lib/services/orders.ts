import { createHash } from "node:crypto";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { db } from "../db";
import { cartItems, carts, confirmations, dishes, orders, restaurants, type Profile } from "../db/schema";
import { checkDish, HIGH_VALUE_LIMIT, needsExtraConfirmation } from "../guardrails/rules";
import { rulesFor } from "./catalog";
import { clean, OrderError, travelMinutes } from "./common";

const CONFIRMATION_MS = 5 * 60 * 1000;
const MAX_QUANTITY = 50;
const STEP_SECONDS = Number(process.env.SIM_STEP_SECONDS ?? 30);
const STAGES = ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Executor = typeof db | Tx;

async function loadCart(x: Executor, profile: Profile) {
  const [cart] = await x.select({ restaurant: restaurants }).from(carts)
    .innerJoin(restaurants, eq(restaurants.id, carts.restaurantId))
    .where(eq(carts.userId, profile.userId));
  if (!cart) return null;
  const items = await x.select({ quantity: cartItems.quantity, dish: dishes }).from(cartItems)
    .innerJoin(dishes, eq(dishes.id, cartItems.dishId))
    .where(eq(cartItems.userId, profile.userId))
    .orderBy(dishes.id);
  if (!items.length) return null;

  const r = cart.restaurant;
  const total = items.reduce((sum, i) => sum + i.dish.price * i.quantity, 0);
  const eta = travelMinutes(r, profile) + Math.max(...items.map((i) => i.dish.prepMinutes));
  const hash = createHash("sha256")
    .update(JSON.stringify([r.id, items.map((i) => [i.dish.id, i.quantity, i.dish.price])]))
    .digest("hex");
  return { restaurant: r, items, total, eta, hash };
}

type Cart = NonNullable<Awaited<ReturnType<typeof loadCart>>>;

const describe = (cart: Cart) => ({
  restaurant_id: cart.restaurant.id,
  restaurant: clean(cart.restaurant.name),
  items: cart.items.map((i) => ({
    dish_id: i.dish.id, name: clean(i.dish.name), quantity: i.quantity,
    price: i.dish.price, line_total: i.dish.price * i.quantity,
  })),
  total: cart.total,
  eta_minutes: cart.eta,
});

/** Re-run every safety rule on the whole cart. */
function assertSafe(cart: Cart, profile: Profile, exclude: string[] = []) {
  if (!cart.restaurant.isOpen) throw new OrderError("This restaurant is closed and cannot take orders.");
  if (cart.restaurant.city !== profile.city) throw new OrderError("This restaurant does not deliver to your city.");
  for (const { dish } of cart.items) {
    const check = checkDish(dish, rulesFor(profile, exclude));
    if (!check.ok) throw new OrderError(`${clean(dish.name)} is blocked: ${check.reasons.join("; ")}`);
  }
}

export async function viewCart(profile: Profile) {
  const cart = await loadCart(db, profile);
  return { cart: cart ? describe(cart) : null, budget: profile.budget };
}

export type CartChange = {
  dish_id: string; quantity?: number; mode?: "add" | "set";
  replace_cart?: boolean; exclude_allergens?: string[];
};

export async function addToCart(profile: Profile, change: CartChange) {
  const quantity = change.quantity ?? 1;
  const mode = change.mode ?? "add";
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > MAX_QUANTITY) {
    throw new OrderError(`Quantity must be between 0 and ${MAX_QUANTITY}.`);
  }
  if (mode === "add" && quantity === 0) throw new OrderError("Use mode 'set' with quantity 0 to remove a dish.");

  await db.transaction(async (tx) => {
    const [found] = await tx.select({ dish: dishes, restaurant: restaurants }).from(dishes)
      .innerJoin(restaurants, eq(restaurants.id, dishes.restaurantId))
      .where(eq(dishes.id, change.dish_id));
    if (!found) throw new OrderError(`No dish with id ${change.dish_id}`);
    const { dish, restaurant } = found;
    const mine = and(eq(cartItems.userId, profile.userId), eq(cartItems.dishId, dish.id));

    if (quantity === 0) {
      await tx.delete(cartItems).where(mine);
      return;
    }
    const check = checkDish(dish, rulesFor(profile, change.exclude_allergens));
    if (!check.ok) throw new OrderError(`${clean(dish.name)} is blocked: ${check.reasons.join("; ")}`);
    if (!restaurant.isOpen) throw new OrderError("This restaurant is closed and cannot take orders.");
    if (restaurant.city !== profile.city) throw new OrderError("This restaurant does not deliver to your city.");

    const [cart] = await tx.select().from(carts).where(eq(carts.userId, profile.userId));
    if (cart && cart.restaurantId !== restaurant.id) {
      const hasItems = (await tx.select().from(cartItems).where(eq(cartItems.userId, profile.userId))).length > 0;
      if (hasItems && !change.replace_cart) {
        throw new OrderError("Your cart has dishes from another restaurant. Set replace_cart to true to start a new cart.");
      }
      await tx.delete(cartItems).where(eq(cartItems.userId, profile.userId));
      await tx.delete(carts).where(eq(carts.userId, profile.userId));
    }
    await tx.insert(carts).values({ userId: profile.userId, restaurantId: restaurant.id }).onConflictDoNothing();

    const [existing] = await tx.select().from(cartItems).where(mine);
    const next = mode === "add" ? (existing?.quantity ?? 0) + quantity : quantity;
    if (next > MAX_QUANTITY) throw new OrderError(`Quantity must be at most ${MAX_QUANTITY}.`);
    await tx.insert(cartItems).values({ userId: profile.userId, dishId: dish.id, quantity: next })
      .onConflictDoUpdate({ target: [cartItems.userId, cartItems.dishId], set: { quantity: next } });
  });
  return viewCart(profile);
}

export type PreviewOptions = { max_total?: number; max_eta_minutes?: number; exclude_allergens?: string[] };

export async function previewOrder(profile: Profile, options: PreviewOptions = {}) {
  const cart = await loadCart(db, profile);
  if (!cart) throw new OrderError("Your cart is empty.");
  assertSafe(cart, profile, options.exclude_allergens);
  if (options.max_total !== undefined && cart.total > options.max_total) {
    throw new OrderError(`Total ₹${cart.total} is over your limit of ₹${options.max_total}.`);
  }
  if (options.max_eta_minutes !== undefined && cart.eta > options.max_eta_minutes) {
    throw new OrderError(`Delivery takes about ${cart.eta} minutes, over your limit of ${options.max_eta_minutes}.`);
  }

  const expiresAt = new Date(Date.now() + CONFIRMATION_MS);
  const [row] = await db.insert(confirmations)
    .values({ userId: profile.userId, cartHash: cart.hash, total: cart.total, expiresAt })
    .returning({ id: confirmations.id });

  const warnings: string[] = [];
  if (cart.total > profile.budget) warnings.push(`Total is above your usual budget of ₹${profile.budget}.`);
  const high = needsExtraConfirmation(cart.total);
  if (high) warnings.push(`Total is above ₹${HIGH_VALUE_LIMIT}. Ask the user to confirm a second time.`);

  return {
    confirmation_id: row.id,
    expires_at: expiresAt.toISOString(),
    ...describe(cart),
    requires_high_value_confirmation: high,
    warnings,
  };
}

export async function placeOrder(profile: Profile, confirmationId: string, confirmHighValue = false) {
  const invalid = "Invalid, expired or already used confirmation id. Run preview_order again.";
  if (!UUID.test(confirmationId)) throw new OrderError(invalid);

  // Any error below rolls the transaction back, so the id is not used up.
  return db.transaction(async (tx) => {
    const [confirmation] = await tx.update(confirmations).set({ usedAt: new Date() })
      .where(and(
        eq(confirmations.id, confirmationId),
        eq(confirmations.userId, profile.userId),
        isNull(confirmations.usedAt),
        gt(confirmations.expiresAt, new Date())))
      .returning();
    if (!confirmation) throw new OrderError(invalid);

    const cart = await loadCart(tx, profile);
    if (!cart || cart.hash !== confirmation.cartHash) {
      throw new OrderError("The cart changed after the preview. Run preview_order again.");
    }
    assertSafe(cart, profile);
    if (needsExtraConfirmation(cart.total) && !confirmHighValue) {
      throw new OrderError(`Order is above ₹${HIGH_VALUE_LIMIT}. Ask the user again, then set confirm_high_value to true.`);
    }

    const [order] = await tx.insert(orders).values({
      userId: profile.userId,
      restaurantId: cart.restaurant.id,
      confirmationId,
      items: cart.items.map((i) => ({ dishId: i.dish.id, name: clean(i.dish.name), quantity: i.quantity, price: i.dish.price })),
      total: cart.total,
      etaMinutes: cart.eta,
    }).returning();
    await tx.delete(cartItems).where(eq(cartItems.userId, profile.userId));
    await tx.delete(carts).where(eq(carts.userId, profile.userId));
    return { order_id: order.id, status: "PLACED", total: order.total, eta_minutes: order.etaMinutes };
  });
}

/** The status simulator: the stage is worked out from the time since the order was placed. */
export function statusOf(order: { placedAt: Date; cancelledAt: Date | null }, now = Date.now()) {
  if (order.cancelledAt) return "CANCELLED";
  const step = Math.floor((now - order.placedAt.getTime()) / (STEP_SECONDS * 1000));
  return STAGES[Math.max(0, Math.min(step, STAGES.length - 1))];
}

async function findOrder(profile: Profile, orderId?: string) {
  if (orderId && !UUID.test(orderId)) throw new OrderError("Order not found.");
  const mine = eq(orders.userId, profile.userId);
  const [order] = await db.select().from(orders)
    .where(orderId ? and(mine, eq(orders.id, orderId)) : mine)
    .orderBy(desc(orders.placedAt)).limit(1);
  if (!order) throw new OrderError("Order not found.");
  return order;
}

export async function trackOrder(profile: Profile, orderId?: string) {
  const order = await findOrder(profile, orderId);
  return {
    order_id: order.id, status: statusOf(order), total: order.total,
    eta_minutes: order.etaMinutes, placed_at: order.placedAt.toISOString(),
  };
}

export async function cancelOrder(profile: Profile, orderId: string) {
  const order = await findOrder(profile, orderId);
  const status = statusOf(order);
  if (status !== "PLACED" && status !== "ACCEPTED") {
    throw new OrderError(`An order that is ${status} cannot be cancelled.`);
  }
  await db.update(orders).set({ cancelledAt: new Date() }).where(eq(orders.id, order.id));
  return { order_id: order.id, status: "CANCELLED" };
}
