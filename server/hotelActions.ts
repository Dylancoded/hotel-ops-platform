import { and, eq, inArray, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import {
  expenses,
  folioLines,
  memberships,
  payments,
  organizations,
  properties,
  folios,
  goodsReceipts,
  guestProfiles,
  housekeepingTasks,
  inventoryItems,
  inventoryMovements,
  posProducts,
  posSaleItems,
  posSales,
  purchaseOrders,
  purchaseRequests,
  reservations,
  rooms,
  suppliers,
  userSecurity,
  users,
} from "../drizzle/schema";
import { getDb } from "./db";
import { hashPassword } from "./security";

export async function createOrganizationWorkspace(input: { name: string; slug: string; timezone: string; currency: string; propertyName: string; propertyCode: string; rooms: number; ownerUserId: number }) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.transaction(async (tx) => {
    const organizationResult = await tx.insert(organizations).values({ name: input.name, slug: input.slug, timezone: input.timezone, currency: input.currency, status: "trial", plan: "starter" });
    const organizationId = Number((organizationResult as unknown as [{ insertId: number }])[0]?.insertId);
    const propertyResult = await tx.insert(properties).values({ organizationId, name: input.propertyName, code: input.propertyCode, rooms: input.rooms, timezone: input.timezone, currency: input.currency, status: "active" });
    const propertyId = Number((propertyResult as unknown as [{ insertId: number }])[0]?.insertId);
    await tx.insert(memberships).values({ organizationId, propertyId: null, userId: input.ownerUserId, role: "owner", status: "active" });
    return { organizationId, propertyId };
  });
}

export async function updateMembershipStatus(input: { organizationId: number; membershipId: number; status: "active" | "suspended" }) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.update(memberships).set({ status: input.status }).where(and(eq(memberships.id, input.membershipId), eq(memberships.organizationId, input.organizationId)));
}

export async function updateMembershipRole(input: { organizationId: number; membershipId: number; role: "group_admin" | "group_operations" | "property_manager" | "front_desk" | "housekeeping" | "procurement" | "finance" | "pos" | "viewer" }) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.update(memberships).set({ role: input.role }).where(and(eq(memberships.id, input.membershipId), eq(memberships.organizationId, input.organizationId)));
}

export async function createLocalHotelUser(input: {
  organizationId: number;
  propertyId?: number;
  username: string;
  name: string;
  email?: string;
  password: string;
  role: "group_admin" | "group_operations" | "property_manager" | "front_desk" | "housekeeping" | "procurement" | "finance" | "pos" | "viewer";
}) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({
        username: input.username.trim().toLowerCase(),
        name: input.name.trim(),
        email: input.email?.trim().toLowerCase() || null,
        loginMethod: "local",
        role: "user",
      })
      .$returningId();
    const userId = user?.id;
    if (!userId) throw new Error("Could not create the hotel user.");

    await tx.insert(userSecurity).values({
      userId,
      passwordHash: hashPassword(input.password),
      passwordChangedAt: new Date(),
    });
    await tx.insert(memberships).values({
      organizationId: input.organizationId,
      propertyId: input.propertyId ?? null,
      userId,
      role: input.role,
      status: "active",
    });
    return { userId };
  });
}

export async function createGuestProfile(input: typeof guestProfiles.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.insert(guestProfiles).values(input);
}

export async function createReservation(input: typeof reservations.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.insert(reservations).values(input);
}

export async function updateReservationStatus(id: number, propertyId: number, status: typeof reservations.$inferSelect["status"]) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.update(reservations).set({ status }).where(and(eq(reservations.id, id), eq(reservations.propertyId, propertyId)));
}

export async function assignReservationRoom(reservationId: number, propertyId: number, roomId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.transaction(async (tx) => {
    await tx.update(reservations).set({ roomId }).where(and(eq(reservations.id, reservationId), eq(reservations.propertyId, propertyId)));
    return tx.update(rooms).set({ status: "occupied" }).where(and(eq(rooms.id, roomId), eq(rooms.propertyId, propertyId)));
  });
}

export async function updateRoomStatus(roomId: number, propertyId: number, status: typeof rooms.$inferSelect["status"], guestName?: string | null) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.update(rooms).set({ status, ...(guestName !== undefined ? { guestName } : {}) }).where(and(eq(rooms.id, roomId), eq(rooms.propertyId, propertyId)));
}

export async function createHousekeepingTask(input: typeof housekeepingTasks.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.insert(housekeepingTasks).values(input);
}

export async function updateHousekeepingTask(id: number, propertyId: number, status: typeof housekeepingTasks.$inferSelect["status"], completedAt?: Date | null) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.update(housekeepingTasks).set({ status, completedAt: completedAt ?? (status === "completed" ? new Date() : null) }).where(and(eq(housekeepingTasks.id, id), eq(housekeepingTasks.propertyId, propertyId)));
}

export async function createSupplier(input: typeof suppliers.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.insert(suppliers).values(input);
}

export async function createPurchaseRequest(input: typeof purchaseRequests.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.insert(purchaseRequests).values(input);
}

export async function createPurchaseOrder(input: typeof purchaseOrders.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.insert(purchaseOrders).values(input);
}

export async function receivePurchaseOrder(input: typeof goodsReceipts.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.transaction(async (tx) => {
    const receipt = await tx.insert(goodsReceipts).values(input);
    await tx.update(purchaseOrders).set({ status: "received" }).where(and(eq(purchaseOrders.id, input.purchaseOrderId), eq(purchaseOrders.propertyId, input.propertyId)));
    return receipt;
  });
}

export async function createInventoryMovement(input: typeof inventoryMovements.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.transaction(async (tx) => {
    const movement = await tx.insert(inventoryMovements).values(input);
    const signedQuantity = input.movementType === "issue" || input.movementType === "transfer_out" ? -Number(input.quantity) : Number(input.quantity);
    await tx.update(inventoryItems).set({ onHand: sql`${inventoryItems.onHand} + ${signedQuantity}` }).where(and(eq(inventoryItems.id, input.inventoryItemId), eq(inventoryItems.propertyId, input.propertyId)));
    return movement;
  });
}

export async function transferInventory(input: { organizationId: number; sourcePropertyId: number; targetPropertyId: number; inventoryItemId: number; quantity: string; reference?: string; createdByUserId: number }) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.transaction(async (tx) => {
    const sourceRows = await tx.select().from(inventoryItems).where(and(eq(inventoryItems.id, input.inventoryItemId), eq(inventoryItems.propertyId, input.sourcePropertyId))).limit(1);
    const source = sourceRows[0];
    if (!source) throw new Error("Source inventory item not found");
    const targetRows = await tx.select().from(inventoryItems).where(and(eq(inventoryItems.propertyId, input.targetPropertyId), eq(inventoryItems.sku, source.sku))).limit(1);
    const target = targetRows[0];
    if (!target) throw new Error("Matching destination inventory item not found");
    const quantity = Number(input.quantity);
    if (Number(source.onHand) < quantity) throw new Error("Insufficient source stock for transfer");
    await tx.insert(inventoryMovements).values([
      { organizationId: input.organizationId, propertyId: input.sourcePropertyId, inventoryItemId: source.id, fromPropertyId: input.sourcePropertyId, toPropertyId: input.targetPropertyId, movementType: "transfer_out", quantity: input.quantity, reference: input.reference, createdByUserId: input.createdByUserId },
      { organizationId: input.organizationId, propertyId: input.targetPropertyId, inventoryItemId: target.id, fromPropertyId: input.sourcePropertyId, toPropertyId: input.targetPropertyId, movementType: "transfer_in", quantity: input.quantity, reference: input.reference, createdByUserId: input.createdByUserId },
    ]);
    await tx.update(inventoryItems).set({ onHand: sql`${inventoryItems.onHand} - ${input.quantity}` }).where(and(eq(inventoryItems.id, source.id), eq(inventoryItems.propertyId, input.sourcePropertyId)));
    await tx.update(inventoryItems).set({ onHand: sql`${inventoryItems.onHand} + ${input.quantity}` }).where(and(eq(inventoryItems.id, target.id), eq(inventoryItems.propertyId, input.targetPropertyId)));
    return { sourceItemId: source.id, targetItemId: target.id };
  });
}

export async function createExpense(input: typeof expenses.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.insert(expenses).values(input);
}

export async function postFolioCharge(input: typeof folioLines.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.transaction(async (tx) => {
    const line = await tx.insert(folioLines).values(input);
    await tx.update(folios).set({ balance: sql`${folios.balance} + ${input.amount}` }).where(and(eq(folios.id, input.folioId), eq(folios.propertyId, input.propertyId)));
    return line;
  });
}

export async function postFolioPayment(input: { organizationId: number; propertyId: number; folioId: number; method: typeof payments.$inferInsert["method"]; reference?: string; amount: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.transaction(async (tx) => {
    const rows = await tx.select().from(folios).where(and(eq(folios.id, input.folioId), eq(folios.propertyId, input.propertyId), eq(folios.organizationId, input.organizationId))).limit(1);
    const folio = rows[0];
    if (!folio) throw new Error("Guest folio not found");
    if (folio.status !== "open") throw new Error("Only open folios can receive payments");
    const amount = Number(input.amount);
    const balance = Number(folio.balance);
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Payment amount must be positive");
    if (amount > balance) throw new Error("Payment cannot exceed the folio balance");
    const nextBalance = Math.max(0, balance - amount).toFixed(2);
    await tx.insert(payments).values({ organizationId: input.organizationId, propertyId: input.propertyId, folioId: input.folioId, method: input.method, reference: input.reference, amount: input.amount, status: "completed", paidAt: new Date() });
    await tx.update(folios).set({ balance: nextBalance, status: nextBalance === "0.00" ? "settled" : "open" }).where(eq(folios.id, input.folioId));
    return { folioId: input.folioId, balance: nextBalance, status: nextBalance === "0.00" ? "settled" : "open" };
  });
}

export async function createPosProduct(input: { organizationId: number; propertyId: number; outlet: string; sku: string; name: string; category: string; price: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const [result] = await db.insert(posProducts).values({ ...input, active: 1 });
  return { productId: Number((result as unknown as { insertId?: number }).insertId) };
}

export async function createPosSale(input: { organizationId: number; propertyId: number; outlet: string; createdByUserId: number; paymentMethod: NonNullable<typeof posSales.$inferInsert["paymentMethod"]>; folioId?: number; items: { productId: number; quantity: number }[] }) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const receiptNumber = `BTD-${new Date().getFullYear()}-${nanoid(8).toUpperCase()}`;
  return db.transaction(async (tx) => {
    const productIds = Array.from(new Set(input.items.map((item) => item.productId)));
    const products = await tx
      .select()
      .from(posProducts)
      .where(and(
        eq(posProducts.organizationId, input.organizationId),
        eq(posProducts.propertyId, input.propertyId),
        eq(posProducts.outlet, input.outlet),
        eq(posProducts.active, 1),
        inArray(posProducts.id, productIds),
      ));
    const productsById = new Map(products.map((product) => [product.id, product]));
    if (productsById.size !== productIds.length) throw new Error("One or more items are unavailable at this outlet");

    const saleItems = input.items.map((item) => {
      const product = productsById.get(item.productId);
      if (!product) throw new Error("One or more items are unavailable at this outlet");
      const quantity = Math.round(item.quantity * 100) / 100;
      const unitPriceCents = Math.round(Number(product.price) * 100);
      const lineTotalCents = Math.round(unitPriceCents * quantity);
      return {
        productId: product.id,
        name: product.name,
        quantity: quantity.toFixed(2),
        unitPrice: (unitPriceCents / 100).toFixed(2),
        lineTotal: (lineTotalCents / 100).toFixed(2),
        lineTotalCents,
      };
    });
    const subtotalCents = saleItems.reduce((sum, item) => sum + item.lineTotalCents, 0);
    const total = (subtotalCents / 100).toFixed(2);
    if (input.paymentMethod === "room_charge" && !input.folioId) throw new Error("Select an open guest folio for a room charge");
    if (input.paymentMethod !== "room_charge" && input.folioId) throw new Error("A guest folio is only valid for a room charge");

    let folio: typeof folios.$inferSelect | undefined;
    if (input.folioId) {
      const folioRows = await tx
        .select()
        .from(folios)
        .where(and(
          eq(folios.id, input.folioId),
          eq(folios.organizationId, input.organizationId),
          eq(folios.propertyId, input.propertyId),
          eq(folios.status, "open"),
        ))
        .limit(1);
      folio = folioRows[0];
      if (!folio) throw new Error("The selected guest folio is no longer open");
    }

    const saleResult = await tx.insert(posSales).values({
      organizationId: input.organizationId,
      propertyId: input.propertyId,
      outlet: input.outlet,
      receiptNumber,
      status: "paid",
      paymentMethod: input.paymentMethod,
      subtotal: total,
      total,
      createdByUserId: input.createdByUserId,
      paidAt: new Date(),
    });
    const saleId = Number((saleResult as unknown as [{ insertId: number }])[0]?.insertId);
    if (!saleId) throw new Error("POS sale could not be created");
    await tx.insert(posSaleItems).values(saleItems.map(({ lineTotalCents: _lineTotalCents, ...item }) => ({ ...item, saleId })));

    if (folio) {
      await tx.insert(folioLines).values({
        organizationId: input.organizationId,
        propertyId: input.propertyId,
        folioId: folio.id,
        category: "Food & beverage",
        description: `POS receipt ${receiptNumber}`,
        quantity: "1.00",
        amount: total,
        postedByUserId: input.createdByUserId,
      });
      await tx.update(folios).set({ balance: sql`${folios.balance} + ${total}` }).where(eq(folios.id, folio.id));
    } else {
      const paymentMethod = input.paymentMethod === "room_charge" ? "other" : input.paymentMethod;
      await tx.insert(payments).values({
        organizationId: input.organizationId,
        propertyId: input.propertyId,
        method: paymentMethod,
        amount: total,
        reference: receiptNumber,
        status: "completed",
        paidAt: new Date(),
      });
    }
    return { saleId, receiptNumber, total };
  });
}
