import { and, desc, eq, isNull, or, sql } from "drizzle-orm";
import {
  expenses,
  folioLines,
  folios,
  inventoryItems,
  memberships,
  organizations,
  organizationModules,
  payments,
  posProducts,
  posSales,
  properties,
  purchaseOrders,
  reservations,
  rooms,
  suppliers,
  users,
} from "../drizzle/schema";
import { getDb } from "./db";

export type HotelScopeInput = {
  organizationId?: number;
  propertyId?: number;
};

export async function getUserMemberships(userId: number, organizationId?: number) {
  const db = await getDb();
  if (!db) return [];
  const conditions = [eq(memberships.userId, userId)];
  if (organizationId) conditions.push(eq(memberships.organizationId, organizationId));
  return db
    .select({ membership: memberships, organization: organizations })
    .from(memberships)
    .innerJoin(organizations, eq(organizations.id, memberships.organizationId))
    .where(and(...conditions));
}

export async function getOrganizationModuleSettings(organizationId: number, propertyId?: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(organizationModules).where(sql`${organizationModules.organizationId} = ${organizationId} and (${propertyId ? sql`${organizationModules.propertyId} = ${propertyId}` : sql`1 = 1`} or ${organizationModules.propertyId} is null)`);
}

export async function upsertOrganizationModuleSetting(input: { organizationId: number; propertyId?: number; moduleKey: string; enabled: number }) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const existing = await db.select().from(organizationModules).where(sql`${organizationModules.organizationId} = ${input.organizationId} and ${organizationModules.moduleKey} = ${input.moduleKey} and (${input.propertyId ? sql`${organizationModules.propertyId} = ${input.propertyId}` : sql`${organizationModules.propertyId} is null`})`).limit(1);
  if (existing[0]) {
    await db.update(organizationModules).set({ enabled: input.enabled }).where(eq(organizationModules.id, existing[0].id));
    return { ...existing[0], enabled: input.enabled };
  }
  const [result] = await db.insert(organizationModules).values(input);
  return { id: Number((result as unknown as { insertId?: number }).insertId), ...input };
}

export async function getOrganizationMembers(organizationId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select({ membership: memberships, user: users }).from(memberships).innerJoin(users, eq(users.id, memberships.userId)).where(eq(memberships.organizationId, organizationId));
}

export async function getAccessibleProperties(userId: number, scope: HotelScopeInput = {}) {
  const db = await getDb();
  if (!db) return [];
  const conditions = [
    eq(memberships.userId, userId),
    eq(memberships.status, "active"),
    or(isNull(memberships.propertyId), eq(memberships.propertyId, properties.id)),
  ];
  if (scope.organizationId) conditions.push(eq(properties.organizationId, scope.organizationId));
  if (scope.propertyId) conditions.push(eq(properties.id, scope.propertyId));
  return db
    .select({
      property: properties,
      role: memberships.role,
      membershipStatus: memberships.status,
    })
    .from(properties)
    .innerJoin(
      memberships,
      and(eq(memberships.organizationId, properties.organizationId), ...conditions),
    )
    .where(eq(properties.status, "active"));
}

export async function hasHotelAccess(userId: number, scope: HotelScopeInput) {
  const rows = await getAccessibleProperties(userId, scope);
  return rows.length > 0;
}

export async function getRoomsForScope(userId: number, scope: HotelScopeInput) {
  const db = await getDb();
  if (!db) return [];
  const accessible = await getAccessibleProperties(userId, scope);
  const propertyIds = accessible.map((row) => row.property.id);
  if (!propertyIds.length) return [];
  return db.select().from(rooms).where(sql`${rooms.propertyId} in (${sql.join(propertyIds.map((id) => sql`${id}`), sql`, `)})`).orderBy(rooms.roomNumber);
}

export async function getReservationsForScope(userId: number, scope: HotelScopeInput) {
  const db = await getDb();
  if (!db) return [];
  const accessible = await getAccessibleProperties(userId, scope);
  const propertyIds = accessible.map((row) => row.property.id);
  if (!propertyIds.length) return [];
  return db.select().from(reservations).where(sql`${reservations.propertyId} in (${sql.join(propertyIds.map((id) => sql`${id}`), sql`, `)})`).orderBy(desc(reservations.arrivalAt));
}

export async function getInventoryForScope(userId: number, scope: HotelScopeInput) {
  const db = await getDb();
  if (!db) return [];
  const accessible = await getAccessibleProperties(userId, scope);
  const propertyIds = accessible.map((row) => row.property.id);
  if (!propertyIds.length) return [];
  return db.select().from(inventoryItems).where(sql`${inventoryItems.propertyId} in (${sql.join(propertyIds.map((id) => sql`${id}`), sql`, `)})`).orderBy(inventoryItems.name);
}

export async function getPurchaseOrdersForScope(userId: number, scope: HotelScopeInput) {
  const db = await getDb();
  if (!db) return [];
  const accessible = await getAccessibleProperties(userId, scope);
  const propertyIds = accessible.map((row) => row.property.id);
  if (!propertyIds.length) return [];
  return db
    .select({ order: purchaseOrders, supplier: suppliers })
    .from(purchaseOrders)
    .leftJoin(suppliers, eq(suppliers.id, purchaseOrders.supplierId))
    .where(sql`${purchaseOrders.propertyId} in (${sql.join(propertyIds.map((id) => sql`${id}`), sql`, `)})`)
    .orderBy(desc(purchaseOrders.createdAt));
}

export async function getFinanceSummaryForScope(userId: number, scope: HotelScopeInput) {
  const db = await getDb();
  if (!db) return { revenue: "0.00", payments: "0.00", folioBalance: "0.00", expenses: "0.00" };
  const accessible = await getAccessibleProperties(userId, scope);
  const propertyIds = accessible.map((row) => row.property.id);
  if (!propertyIds.length) return { revenue: "0.00", payments: "0.00", folioBalance: "0.00", expenses: "0.00" };
  const propertyFilter = sql` in (${sql.join(propertyIds.map((id) => sql`${id}`), sql`, `)})`;
  const [paymentRows, folioRows, expenseRows] = await Promise.all([
    db.select({ total: sql<string>`coalesce(sum(${payments.amount}), 0)` }).from(payments).where(sql`${payments.propertyId}${propertyFilter}`),
    db.select({ total: sql<string>`coalesce(sum(${folios.balance}), 0)` }).from(folios).where(sql`${folios.propertyId}${propertyFilter}`),
    db.select({ total: sql<string>`coalesce(sum(${expenses.amount}), 0)` }).from(expenses).where(sql`${expenses.propertyId}${propertyFilter}`),
  ]);
  const totalPayments = paymentRows[0]?.total ?? "0.00";
  return { revenue: totalPayments, payments: totalPayments, folioBalance: folioRows[0]?.total ?? "0.00", expenses: expenseRows[0]?.total ?? "0.00" };
}

export async function getFinanceDetailsForScope(userId: number, scope: HotelScopeInput) {
  const db = await getDb();
  if (!db) return { folios: [], charges: [], payments: [], expenses: [] };
  const accessible = await getAccessibleProperties(userId, scope);
  const propertyIds = accessible.map((row) => row.property.id);
  if (!propertyIds.length) return { folios: [], charges: [], payments: [], expenses: [] };
  const propertyList = sql.join(propertyIds.map((id) => sql`${id}`), sql`, `);
  const [folioRows, chargeRows, paymentRows, expenseRows] = await Promise.all([
    db.select({ folio: folios, property: properties }).from(folios).innerJoin(properties, eq(properties.id, folios.propertyId)).where(sql`${folios.propertyId} in (${propertyList})`).orderBy(desc(folios.updatedAt)).limit(50),
    db.select({ charge: folioLines, property: properties }).from(folioLines).innerJoin(properties, eq(properties.id, folioLines.propertyId)).where(sql`${folioLines.propertyId} in (${propertyList})`).orderBy(desc(folioLines.postedAt)).limit(50),
    db.select({ payment: payments, property: properties }).from(payments).innerJoin(properties, eq(properties.id, payments.propertyId)).where(sql`${payments.propertyId} in (${propertyList})`).orderBy(desc(payments.paidAt)).limit(50),
    db.select({ expense: expenses, property: properties }).from(expenses).innerJoin(properties, eq(properties.id, expenses.propertyId)).where(sql`${expenses.propertyId} in (${propertyList})`).orderBy(desc(expenses.incurredAt)).limit(50),
  ]);
  return { folios: folioRows, charges: chargeRows, payments: paymentRows, expenses: expenseRows };
}

export async function getPosProductsForScope(userId: number, scope: HotelScopeInput) {
  const db = await getDb();
  if (!db) return [];
  const accessible = await getAccessibleProperties(userId, scope);
  const propertyIds = accessible.map((row) => row.property.id);
  if (!propertyIds.length) return [];
  return db.select().from(posProducts).where(sql`${posProducts.propertyId} in (${sql.join(propertyIds.map((id) => sql`${id}`), sql`, `)}) and ${posProducts.active} = 1`).orderBy(posProducts.category, posProducts.name);
}

export async function getPosSalesForScope(userId: number, scope: HotelScopeInput) {
  const db = await getDb();
  if (!db) return [];
  const accessible = await getAccessibleProperties(userId, scope);
  const propertyIds = accessible.map((row) => row.property.id);
  if (!propertyIds.length) return [];
  return db.select().from(posSales).where(sql`${posSales.propertyId} in (${sql.join(propertyIds.map((id) => sql`${id}`), sql`, `)})`).orderBy(desc(posSales.createdAt)).limit(20);
}

export async function getOpenPosFoliosForScope(userId: number, scope: HotelScopeInput) {
  const db = await getDb();
  if (!db) return [];
  const accessible = await getAccessibleProperties(userId, scope);
  const propertyIds = accessible.map((row) => row.property.id);
  if (!propertyIds.length) return [];
  const propertyList = sql.join(propertyIds.map((id) => sql`${id}`), sql`, `);
  return db
    .select({ folio: folios, roomNumber: rooms.roomNumber })
    .from(folios)
    .leftJoin(reservations, eq(reservations.id, folios.reservationId))
    .leftJoin(rooms, eq(rooms.id, reservations.roomId))
    .where(sql`${folios.propertyId} in (${propertyList}) and ${folios.status} = 'open'`)
    .orderBy(folios.guestName);
}

export async function getPosSummaryForScope(userId: number, scope: HotelScopeInput) {
  const db = await getDb();
  if (!db) return { sales: "0.00", transactions: 0 };
  const accessible = await getAccessibleProperties(userId, scope);
  const propertyIds = accessible.map((row) => row.property.id);
  if (!propertyIds.length) return { sales: "0.00", transactions: 0 };
  const propertyList = sql.join(propertyIds.map((id) => sql`${id}`), sql`, `);
  const rows = await db.select({ sales: sql<string>`coalesce(sum(${posSales.total}), 0)`, transactions: sql<number>`count(*)` }).from(posSales).where(sql`${posSales.propertyId} in (${propertyList}) and ${posSales.status} = 'paid' and date(${posSales.paidAt}) = current_date()`);
  const summary = rows[0];
  return { sales: summary?.sales ?? "0.00", transactions: Number(summary?.transactions ?? 0) };
}

export async function getDashboardCounts(userId: number, scope: HotelScopeInput) {
  const db = await getDb();
  if (!db) return { rooms: 0, readyRooms: 0, arrivals: 0, departures: 0, lowStockItems: 0, openPurchaseOrders: 0 };
  const accessible = await getAccessibleProperties(userId, scope);
  const propertyIds = accessible.map((row) => row.property.id);
  if (!propertyIds.length) return { rooms: 0, readyRooms: 0, arrivals: 0, departures: 0, lowStockItems: 0, openPurchaseOrders: 0 };
  const propertyList = sql.join(propertyIds.map((id) => sql`${id}`), sql`, `);
  const [roomRows, readyRows, arrivalRows, departureRows, lowStockRows, orderRows] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(rooms).where(sql`${rooms.propertyId} in (${propertyList})`),
    db.select({ count: sql<number>`count(*)` }).from(rooms).where(sql`${rooms.propertyId} in (${propertyList}) and ${rooms.status} = 'ready'`),
    db.select({ count: sql<number>`count(*)` }).from(reservations).where(sql`${reservations.propertyId} in (${propertyList}) and date(${reservations.arrivalAt}) = current_date()`),
    db.select({ count: sql<number>`count(*)` }).from(reservations).where(sql`${reservations.propertyId} in (${propertyList}) and date(${reservations.departureAt}) = current_date()`),
    db.select({ count: sql<number>`count(*)` }).from(inventoryItems).where(sql`${inventoryItems.propertyId} in (${propertyList}) and ${inventoryItems.onHand} <= ${inventoryItems.reorderLevel}`),
    db.select({ count: sql<number>`count(*)` }).from(purchaseOrders).where(sql`${purchaseOrders.propertyId} in (${propertyList}) and ${purchaseOrders.status} in ('pending_approval', 'approved', 'partially_received')`),
  ]);
  return {
    rooms: Number(roomRows[0]?.count ?? 0),
    readyRooms: Number(readyRows[0]?.count ?? 0),
    arrivals: Number(arrivalRows[0]?.count ?? 0),
    departures: Number(departureRows[0]?.count ?? 0),
    lowStockItems: Number(lowStockRows[0]?.count ?? 0),
    openPurchaseOrders: Number(orderRows[0]?.count ?? 0),
  };
}
