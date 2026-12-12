import { decimal, int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/** Local hotel staff accounts. */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  username: varchar("username", { length: 64 }).unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const systemSettings = mysqlTable("systemSettings", {
  id: int("id").primaryKey(),
  setupComplete: int("setupComplete").default(0).notNull(),
});

/** Customer account / tenant boundary. All operational data is owned by an organization. */
export const organizations = mysqlTable("organizations", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 180 }).notNull(),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  plan: mysqlEnum("plan", ["starter", "growth", "enterprise"]).default("starter").notNull(),
  status: mysqlEnum("status", ["trial", "active", "suspended"]).default("trial").notNull(),
  timezone: varchar("timezone", { length: 64 }).default("UTC").notNull(),
  currency: varchar("currency", { length: 3 }).default("KES").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Organization = typeof organizations.$inferSelect;
export type InsertOrganization = typeof organizations.$inferInsert;

/** Commercial module rollout settings owned by a tenant. */
export const organizationModules = mysqlTable("organizationModules", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").notNull(),
  propertyId: int("propertyId"),
  moduleKey: varchar("moduleKey", { length: 64 }).notNull(),
  enabled: int("enabled").default(1).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type OrganizationModule = typeof organizationModules.$inferSelect;
export type InsertOrganizationModule = typeof organizationModules.$inferInsert;

/** Hotel property belonging to an organization. */
export const properties = mysqlTable("properties", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").notNull(),
  name: varchar("name", { length: 180 }).notNull(),
  code: varchar("code", { length: 32 }).notNull(),
  rooms: int("rooms").default(0).notNull(),
  timezone: varchar("timezone", { length: 64 }).default("UTC").notNull(),
  currency: varchar("currency", { length: 3 }).default("KES").notNull(),
  status: mysqlEnum("status", ["active", "setup", "inactive"]).default("setup").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Property = typeof properties.$inferSelect;
export type InsertProperty = typeof properties.$inferInsert;

/** User access within an organization, optionally scoped to a single property. */
export const memberships = mysqlTable("memberships", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").notNull(),
  propertyId: int("propertyId"),
  userId: int("userId").notNull(),
  role: mysqlEnum("role", [
    "owner",
    "group_admin",
    "group_operations",
    "property_manager",
    "front_desk",
    "housekeeping",
    "procurement",
    "finance",
    "pos",
    "viewer",
  ]).default("viewer").notNull(),
  status: mysqlEnum("status", ["invited", "active", "suspended"]).default("active").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Membership = typeof memberships.$inferSelect;
export type InsertMembership = typeof memberships.$inferInsert;

/** Password-security metadata for future local-password or SSO fallback flows. Never store plaintext passwords. */
export const userSecurity = mysqlTable("userSecurity", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  passwordHash: varchar("passwordHash", { length: 255 }),
  passwordChangedAt: timestamp("passwordChangedAt"),
  resetTokenHash: varchar("resetTokenHash", { length: 128 }),
  resetTokenExpiresAt: timestamp("resetTokenExpiresAt"),
  failedAttempts: int("failedAttempts").default(0).notNull(),
  lockedUntil: timestamp("lockedUntil"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type UserSecurity = typeof userSecurity.$inferSelect;
export type InsertUserSecurity = typeof userSecurity.$inferInsert;

export const rooms = mysqlTable("rooms", {
  id: int("id").autoincrement().primaryKey(),
  propertyId: int("propertyId").notNull(),
  roomNumber: varchar("roomNumber", { length: 16 }).notNull(),
  roomType: varchar("roomType", { length: 80 }).notNull(),
  floor: int("floor").default(1).notNull(),
  status: mysqlEnum("status", ["ready", "occupied", "dirty", "inspect", "in_service", "out_of_order"]).default("ready").notNull(),
  guestName: varchar("guestName", { length: 160 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Room = typeof rooms.$inferSelect;
export type InsertRoom = typeof rooms.$inferInsert;

export const reservations = mysqlTable("reservations", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").notNull(),
  propertyId: int("propertyId").notNull(),
  roomId: int("roomId"),
  confirmationCode: varchar("confirmationCode", { length: 32 }).notNull().unique(),
  guestName: varchar("guestName", { length: 160 }).notNull(),
  guestEmail: varchar("guestEmail", { length: 320 }),
  roomType: varchar("roomType", { length: 80 }).notNull(),
  status: mysqlEnum("status", ["confirmed", "checked_in", "checked_out", "cancelled", "no_show"]).default("confirmed").notNull(),
  arrivalAt: timestamp("arrivalAt").notNull(),
  departureAt: timestamp("departureAt").notNull(),
  adults: int("adults").default(1).notNull(),
  children: int("children").default(0).notNull(),
  totalAmount: decimal("totalAmount", { precision: 12, scale: 2 }).default("0.00").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Reservation = typeof reservations.$inferSelect;
export type InsertReservation = typeof reservations.$inferInsert;

export const suppliers = mysqlTable("suppliers", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").notNull(),
  name: varchar("name", { length: 180 }).notNull(),
  contactName: varchar("contactName", { length: 160 }),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 40 }),
  status: mysqlEnum("status", ["active", "inactive"]).default("active").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Supplier = typeof suppliers.$inferSelect;
export type InsertSupplier = typeof suppliers.$inferInsert;

export const inventoryItems = mysqlTable("inventoryItems", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").notNull(),
  propertyId: int("propertyId").notNull(),
  sku: varchar("sku", { length: 48 }).notNull(),
  name: varchar("name", { length: 180 }).notNull(),
  category: varchar("category", { length: 80 }).notNull(),
  unit: varchar("unit", { length: 24 }).default("unit").notNull(),
  onHand: decimal("onHand", { precision: 12, scale: 2 }).default("0.00").notNull(),
  parLevel: decimal("parLevel", { precision: 12, scale: 2 }).default("0.00").notNull(),
  reorderLevel: decimal("reorderLevel", { precision: 12, scale: 2 }).default("0.00").notNull(),
  unitCost: decimal("unitCost", { precision: 12, scale: 2 }).default("0.00").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type InventoryItem = typeof inventoryItems.$inferSelect;
export type InsertInventoryItem = typeof inventoryItems.$inferInsert;

export const purchaseOrders = mysqlTable("purchaseOrders", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").notNull(),
  propertyId: int("propertyId").notNull(),
  supplierId: int("supplierId"),
  number: varchar("number", { length: 32 }).notNull().unique(),
  status: mysqlEnum("status", ["draft", "pending_approval", "approved", "partially_received", "received", "cancelled"]).default("draft").notNull(),
  totalAmount: decimal("totalAmount", { precision: 12, scale: 2 }).default("0.00").notNull(),
  expectedAt: timestamp("expectedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type PurchaseOrder = typeof purchaseOrders.$inferSelect;
export type InsertPurchaseOrder = typeof purchaseOrders.$inferInsert;

export const folios = mysqlTable("folios", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").notNull(),
  propertyId: int("propertyId").notNull(),
  reservationId: int("reservationId"),
  guestName: varchar("guestName", { length: 160 }).notNull(),
  status: mysqlEnum("status", ["open", "settled", "void"]).default("open").notNull(),
  balance: decimal("balance", { precision: 12, scale: 2 }).default("0.00").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Folio = typeof folios.$inferSelect;
export type InsertFolio = typeof folios.$inferInsert;

export const payments = mysqlTable("payments", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").notNull(),
  propertyId: int("propertyId").notNull(),
  folioId: int("folioId"),
  method: mysqlEnum("method", ["cash", "card", "bank_transfer", "mobile_money", "other"]).notNull(),
  reference: varchar("reference", { length: 96 }),
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
  status: mysqlEnum("status", ["pending", "completed", "refunded", "void"]).default("completed").notNull(),
  paidAt: timestamp("paidAt").defaultNow().notNull(),
});

export type Payment = typeof payments.$inferSelect;
export type InsertPayment = typeof payments.$inferInsert;

export const expenses = mysqlTable("expenses", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").notNull(),
  propertyId: int("propertyId").notNull(),
  category: varchar("category", { length: 80 }).notNull(),
  description: varchar("description", { length: 240 }).notNull(),
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
  status: mysqlEnum("status", ["draft", "submitted", "approved", "rejected", "paid"]).default("draft").notNull(),
  incurredAt: timestamp("incurredAt").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Expense = typeof expenses.$inferSelect;
export type InsertExpense = typeof expenses.$inferInsert;

export const guestProfiles = mysqlTable("guestProfiles", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").notNull(),
  propertyId: int("propertyId"),
  firstName: varchar("firstName", { length: 80 }).notNull(),
  lastName: varchar("lastName", { length: 80 }).notNull(),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 40 }),
  preferences: text("preferences"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type GuestProfile = typeof guestProfiles.$inferSelect;
export type InsertGuestProfile = typeof guestProfiles.$inferInsert;

export const housekeepingTasks = mysqlTable("housekeepingTasks", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").notNull(),
  propertyId: int("propertyId").notNull(),
  roomId: int("roomId").notNull(),
  assignedToUserId: int("assignedToUserId"),
  taskType: mysqlEnum("taskType", ["cleaning", "inspection", "turndown", "maintenance"]).default("cleaning").notNull(),
  status: mysqlEnum("status", ["queued", "in_progress", "completed", "blocked"]).default("queued").notNull(),
  priority: mysqlEnum("priority", ["low", "normal", "high", "urgent"]).default("normal").notNull(),
  notes: text("notes"),
  dueAt: timestamp("dueAt"),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type HousekeepingTask = typeof housekeepingTasks.$inferSelect;
export type InsertHousekeepingTask = typeof housekeepingTasks.$inferInsert;

export const purchaseRequests = mysqlTable("purchaseRequests", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").notNull(),
  propertyId: int("propertyId").notNull(),
  requestedByUserId: int("requestedByUserId").notNull(),
  itemName: varchar("itemName", { length: 180 }).notNull(),
  quantity: decimal("quantity", { precision: 12, scale: 2 }).default("1.00").notNull(),
  unit: varchar("unit", { length: 24 }).default("unit").notNull(),
  reason: varchar("reason", { length: 240 }),
  status: mysqlEnum("status", ["draft", "submitted", "approved", "rejected", "converted"]).default("submitted").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type PurchaseRequest = typeof purchaseRequests.$inferSelect;
export type InsertPurchaseRequest = typeof purchaseRequests.$inferInsert;

export const goodsReceipts = mysqlTable("goodsReceipts", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").notNull(),
  propertyId: int("propertyId").notNull(),
  purchaseOrderId: int("purchaseOrderId").notNull(),
  receivedByUserId: int("receivedByUserId").notNull(),
  reference: varchar("reference", { length: 96 }),
  status: mysqlEnum("status", ["draft", "posted", "void"]).default("posted").notNull(),
  receivedAt: timestamp("receivedAt").defaultNow().notNull(),
});

export type GoodsReceipt = typeof goodsReceipts.$inferSelect;
export type InsertGoodsReceipt = typeof goodsReceipts.$inferInsert;

export const inventoryMovements = mysqlTable("inventoryMovements", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").notNull(),
  propertyId: int("propertyId").notNull(),
  inventoryItemId: int("inventoryItemId").notNull(),
  fromPropertyId: int("fromPropertyId"),
  toPropertyId: int("toPropertyId"),
  movementType: mysqlEnum("movementType", ["receipt", "issue", "transfer_in", "transfer_out", "adjustment"]).notNull(),
  quantity: decimal("quantity", { precision: 12, scale: 2 }).notNull(),
  reference: varchar("reference", { length: 96 }),
  createdByUserId: int("createdByUserId").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type InventoryMovement = typeof inventoryMovements.$inferSelect;
export type InsertInventoryMovement = typeof inventoryMovements.$inferInsert;

export const folioLines = mysqlTable("folioLines", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").notNull(),
  propertyId: int("propertyId").notNull(),
  folioId: int("folioId").notNull(),
  category: varchar("category", { length: 80 }).notNull(),
  description: varchar("description", { length: 240 }).notNull(),
  quantity: decimal("quantity", { precision: 12, scale: 2 }).default("1.00").notNull(),
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
  postedByUserId: int("postedByUserId").notNull(),
  postedAt: timestamp("postedAt").defaultNow().notNull(),
});

export type FolioLine = typeof folioLines.$inferSelect;
export type InsertFolioLine = typeof folioLines.$inferInsert;

export const posProducts = mysqlTable("posProducts", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").notNull(),
  propertyId: int("propertyId").notNull(),
  outlet: varchar("outlet", { length: 80 }).notNull(),
  sku: varchar("sku", { length: 48 }).notNull(),
  name: varchar("name", { length: 180 }).notNull(),
  category: varchar("category", { length: 80 }).notNull(),
  price: decimal("price", { precision: 12, scale: 2 }).notNull(),
  active: int("active").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type PosProduct = typeof posProducts.$inferSelect;
export type InsertPosProduct = typeof posProducts.$inferInsert;

export const posSales = mysqlTable("posSales", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").notNull(),
  propertyId: int("propertyId").notNull(),
  outlet: varchar("outlet", { length: 80 }).notNull(),
  receiptNumber: varchar("receiptNumber", { length: 48 }).notNull().unique(),
  status: mysqlEnum("status", ["open", "paid", "void"]).default("open").notNull(),
  paymentMethod: mysqlEnum("paymentMethod", ["cash", "card", "mobile_money", "room_charge", "other"]),
  subtotal: decimal("subtotal", { precision: 12, scale: 2 }).default("0.00").notNull(),
  total: decimal("total", { precision: 12, scale: 2 }).default("0.00").notNull(),
  createdByUserId: int("createdByUserId").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  paidAt: timestamp("paidAt"),
});

export type PosSale = typeof posSales.$inferSelect;
export type InsertPosSale = typeof posSales.$inferInsert;

export const posSaleItems = mysqlTable("posSaleItems", {
  id: int("id").autoincrement().primaryKey(),
  saleId: int("saleId").notNull(),
  productId: int("productId"),
  name: varchar("name", { length: 180 }).notNull(),
  quantity: decimal("quantity", { precision: 12, scale: 2 }).default("1.00").notNull(),
  unitPrice: decimal("unitPrice", { precision: 12, scale: 2 }).notNull(),
  lineTotal: decimal("lineTotal", { precision: 12, scale: 2 }).notNull(),
});

export type PosSaleItem = typeof posSaleItems.$inferSelect;
export type InsertPosSaleItem = typeof posSaleItems.$inferInsert;

export const organizationInvites = mysqlTable("organizationInvites", {
  id: int("id").autoincrement().primaryKey(),
  organizationId: int("organizationId").notNull(),
  propertyId: int("propertyId"),
  email: varchar("email", { length: 320 }).notNull(),
  role: mysqlEnum("role", ["group_admin", "group_operations", "property_manager", "front_desk", "housekeeping", "procurement", "finance", "pos", "viewer"]).default("viewer").notNull(),
  tokenHash: varchar("tokenHash", { length: 128 }).notNull().unique(),
  status: mysqlEnum("status", ["pending", "accepted", "expired", "revoked"]).default("pending").notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  invitedByUserId: int("invitedByUserId").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type OrganizationInvite = typeof organizationInvites.$inferSelect;
export type InsertOrganizationInvite = typeof organizationInvites.$inferInsert;
