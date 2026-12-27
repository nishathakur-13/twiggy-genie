import { createHash, randomBytes } from "node:crypto";
import { and, asc, eq, gt, isNull } from "drizzle-orm";
import { db } from "../db";
import {
  confirmations, dishes, groupItems, groupOrders, orders, profiles, restaurants, users, type Profile,
} from "../db/schema";
import { checkDish, HIGH_VALUE_LIMIT, needsExtraConfirmation } from "../guardrails/rules";
import { rulesFor } from "./catalog";
import { clean, OrderError, travelMinutes } from "./common";

const CONFIRMATION_MS = 5 * 60 * 1000;
const MAX_PEOPLE = 10;
const MAX_QUANTITY = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Executor = typeof db | Tx;

/** Finds the group. Inside a transaction, `lock` makes adds and placing wait for each other. */
async function findGroup(x: Executor, code: string, lock = false) {
  const query = x.select().from(groupOrders).where(eq(groupOrders.code, code.trim().toUpperCase()));
  const [group] = lock ? await query.for("update") : await query;
  if (!group) throw new OrderError("Group order not found. Check the link or code.");
  return group;
}

async function load(x: Executor, code: string, lock = false) {
  const group = await findGroup(x, code, lock);
  const [restaurant] = await x.select().from(restaurants).where(eq(restaurants.id, group.restaurantId));
  const [host] = await x.select().from(profiles).where(eq(profiles.userId, group.hostId));
  const lines = await x.select({ quantity: groupItems.quantity, dish: dishes, member: profiles, email: users.email })
    .from(groupItems)
    .innerJoin(dishes, eq(dishes.id, groupItems.dishId))
    .innerJoin(profiles, eq(profiles.userId, groupItems.userId))
    .innerJoin(users, eq(users.id, groupItems.userId))
    .where(eq(groupItems.code, group.code))
    .orderBy(asc(groupItems.userId), asc(groupItems.dishId));

  const total = lines.reduce((sum, l) => sum + l.dish.price * l.quantity, 0);
  const eta = lines.length ? travelMinutes(restaurant, host) + Math.max(...lines.map((l) => l.dish.prepMinutes)) : 0;
  const hash = createHash("sha256")
    .update(JSON.stringify(["group", group.code, restaurant.id,
      lines.map((l) => [l.member.userId, l.dish.id, l.quantity, l.dish.price])]))
    .digest("hex");
  return { group, restaurant, host, lines, total, eta, hash };
}

type Loaded = Awaited<ReturnType<typeof load>>;

const nameOf = (email: string | null) => clean(email?.split("@")[0] ?? "Guest").slice(0, 30);

/** Every dish is checked again against the diet and allergies of the person who added it. */
function assertSafe({ restaurant, host, lines }: Loaded) {
  if (!lines.length) throw new OrderError("Nobody has added a dish yet.");
  if (!restaurant.isOpen) throw new OrderError("This restaurant is closed and cannot take orders.");
  if (restaurant.city !== host.city) throw new OrderError("This restaurant does not deliver to the host's city.");
  for (const line of lines) {
    if (!checkDish(line.dish, rulesFor(line.member)).ok) {
      // No reason here: one person's allergies are not shown to the others.
      throw new OrderError(`${nameOf(line.email)} needs to remove ${clean(line.dish.name)} before ordering.`);
    }
  }
}

export async function createGroup(profile: Profile, restaurantId: string) {
  const [restaurant] = await db.select().from(restaurants).where(eq(restaurants.id, restaurantId));
  if (!restaurant) throw new OrderError("Restaurant not found.");
  if (!restaurant.isOpen) throw new OrderError("This restaurant is closed and cannot take orders.");
  if (restaurant.city !== profile.city) throw new OrderError("This restaurant does not deliver to your city.");
  const code = randomBytes(5).toString("hex").toUpperCase();
  await db.insert(groupOrders).values({ code, hostId: profile.userId, restaurantId });
  return { code };
}

export async function viewGroup(profile: Profile, code: string) {
  const { group, restaurant, lines, total, eta } = await load(db, code);
  const people = new Map<string, {
    name: string; you: boolean; host: boolean; subtotal: number;
    items: { dish_id: string; name: string; quantity: number; line_total: number }[];
  }>();
  for (const l of lines) {
    const id = l.member.userId;
    const person = people.get(id) ?? {
      name: nameOf(l.email), you: id === profile.userId, host: id === group.hostId, subtotal: 0, items: [],
    };
    person.subtotal += l.dish.price * l.quantity;
    person.items.push({
      dish_id: l.dish.id, name: clean(l.dish.name), quantity: l.quantity, line_total: l.dish.price * l.quantity,
    });
    people.set(id, person);
  }
  return {
    code: group.code,
    restaurant_id: restaurant.id,
    restaurant: clean(restaurant.name),
    is_host: group.hostId === profile.userId,
    order_id: group.orderId,
    total,
    eta_minutes: eta,
    people: [...people.values()],
  };
}

/** Sets how many of a dish this person wants. 0 removes it. */
export async function setGroupItem(profile: Profile, code: string, dishId: string, quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > MAX_QUANTITY) {
    throw new OrderError(`Quantity must be between 0 and ${MAX_QUANTITY}.`);
  }
  await db.transaction(async (tx) => {
    const group = await findGroup(tx, code, true);
    if (group.orderId) throw new OrderError("This group order has already been placed.");
    const mine = and(eq(groupItems.code, group.code), eq(groupItems.userId, profile.userId), eq(groupItems.dishId, dishId));
    if (quantity === 0) {
      await tx.delete(groupItems).where(mine);
      return;
    }
    const [found] = await tx.select({ dish: dishes, restaurant: restaurants }).from(dishes)
      .innerJoin(restaurants, eq(restaurants.id, dishes.restaurantId))
      .where(eq(dishes.id, dishId));
    if (!found || found.restaurant.id !== group.restaurantId) {
      throw new OrderError("That dish is not from this group's restaurant.");
    }
    if (!found.restaurant.isOpen) throw new OrderError("This restaurant is closed and cannot take orders.");
    const check = checkDish(found.dish, rulesFor(profile));
    if (!check.ok) throw new OrderError(`${clean(found.dish.name)} is blocked: ${check.reasons.join("; ")}`);

    const members = new Set((await tx.select({ id: groupItems.userId }).from(groupItems)
      .where(eq(groupItems.code, group.code))).map((m) => m.id));
    if (!members.has(profile.userId) && members.size >= MAX_PEOPLE) {
      throw new OrderError(`A group can have at most ${MAX_PEOPLE} people.`);
    }
    await tx.insert(groupItems).values({ code: group.code, userId: profile.userId, dishId, quantity })
      .onConflictDoUpdate({ target: [groupItems.code, groupItems.userId, groupItems.dishId], set: { quantity } });
  });
  return viewGroup(profile, code);
}

function assertHost(profile: Profile, group: { hostId: string; orderId: string | null }) {
  if (group.hostId !== profile.userId) throw new OrderError("Only the person who started the group can order.");
  if (group.orderId) throw new OrderError("This group order has already been placed.");
}

export async function previewGroup(profile: Profile, code: string) {
  const loaded = await load(db, code);
  assertHost(profile, loaded.group);
  assertSafe(loaded);
  const [row] = await db.insert(confirmations)
    .values({
      userId: profile.userId, cartHash: loaded.hash, total: loaded.total,
      expiresAt: new Date(Date.now() + CONFIRMATION_MS),
    })
    .returning({ id: confirmations.id });
  return {
    confirmation_id: row.id,
    total: loaded.total,
    eta_minutes: loaded.eta,
    requires_high_value_confirmation: needsExtraConfirmation(loaded.total),
  };
}

export async function placeGroup(profile: Profile, code: string, confirmationId: string, confirmHighValue = false) {
  const invalid = "This preview is invalid or expired. Review the order again.";
  if (!UUID.test(confirmationId)) throw new OrderError(invalid);

  // Any error below rolls the transaction back, so the confirmation id is not used up.
  return db.transaction(async (tx) => {
    const loaded = await load(tx, code, true);
    assertHost(profile, loaded.group);
    const [confirmation] = await tx.update(confirmations).set({ usedAt: new Date() })
      .where(and(
        eq(confirmations.id, confirmationId),
        eq(confirmations.userId, profile.userId),
        isNull(confirmations.usedAt),
        gt(confirmations.expiresAt, new Date())))
      .returning();
    if (!confirmation) throw new OrderError(invalid);
    if (confirmation.cartHash !== loaded.hash) throw new OrderError("Someone changed the order. Review it again.");
    assertSafe(loaded);
    if (needsExtraConfirmation(loaded.total) && !confirmHighValue) {
      throw new OrderError(`Order is above ₹${HIGH_VALUE_LIMIT}. Confirm a second time.`);
    }
    const [order] = await tx.insert(orders).values({
      userId: profile.userId,
      restaurantId: loaded.restaurant.id,
      confirmationId,
      items: loaded.lines.map((l) => ({
        dishId: l.dish.id, name: `${clean(l.dish.name)} (for ${nameOf(l.email)})`,
        quantity: l.quantity, price: l.dish.price,
      })),
      total: loaded.total,
      etaMinutes: loaded.eta,
    }).returning();
    await tx.update(groupOrders).set({ orderId: order.id }).where(eq(groupOrders.code, loaded.group.code));
    return { order_id: order.id, status: "PLACED", total: order.total, eta_minutes: order.etaMinutes };
  });
}
