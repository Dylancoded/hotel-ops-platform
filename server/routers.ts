import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import {
  getAccessibleProperties,
  getDashboardCounts,
  getFinanceSummaryForScope,
  getFinanceDetailsForScope,
  getInventoryForScope,
  getPurchaseOrdersForScope,
  getPosProductsForScope,
  getPosSalesForScope,
  getOpenPosFoliosForScope,
  getPosSummaryForScope,
  getReservationsForScope,
  getRoomsForScope,
  getUserMemberships,
  getOrganizationMembers,
  getOrganizationModuleSettings,
  upsertOrganizationModuleSetting,
  hasHotelAccess,
} from "./hotelDb";
import { canAccessModule, isHotelModuleEnabled, type HotelModule, type HotelRole } from "@shared/hotel";
import { assignReservationRoom, createExpense, createGuestProfile, createHousekeepingTask, createInventoryMovement, transferInventory, createLocalHotelUser, createOrganizationWorkspace, updateMembershipRole, updateMembershipStatus, createPosProduct, createPosSale, createPurchaseOrder, createPurchaseRequest, createReservation, createSupplier, postFolioCharge, postFolioPayment, receivePurchaseOrder, updateHousekeepingTask, updateReservationStatus, updateRoomStatus } from "./hotelActions";
import { createPasswordReset, getUserSecurity, hashResetToken, resetPasswordWithToken, setUserPassword, validatePasswordPolicy, verifyPassword } from "./security";
import {
  authenticateLocalUser,
  createInitialAdmin,
  createSessionToken,
  getLocalSetupStatus,
  SESSION_DURATION_MS,
} from "./localAuth";

const scopeInput = z.object({
  organizationId: z.number().int().positive().optional(),
  propertyId: z.number().int().positive().optional(),
});

const roleMap: Record<string, HotelRole> = {
  group_admin: "group_admin",
  group_operations: "group_admin",
  property_manager: "property_manager",
  front_desk: "front_desk",
  housekeeping: "housekeeping",
  pos: "pos_operator",
  procurement: "procurement",
  finance: "finance",
  owner: "group_admin",
  viewer: "finance",
};

async function requireScope(userId: number, input: z.infer<typeof scopeInput>) {
  const accessible = await getAccessibleProperties(userId, input);
  if (input.propertyId && !accessible.some((row) => row.property.id === input.propertyId)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "You do not have access to this property." });
  }
  if (input.organizationId && !accessible.some((row) => row.property.organizationId === input.organizationId)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "You do not have access to this hotel account." });
  }
  return accessible;
}

async function requireModuleScope(userId: number, input: z.infer<typeof scopeInput>, module: HotelModule, enforceModuleSetting = true) {
  const rows = await requireScope(userId, input);
  const propertyRole = rows.find((row) => !input.propertyId || row.property.id === input.propertyId)?.role;
  const role = propertyRole ? roleMap[propertyRole] : undefined;
  if (!role || !canAccessModule(role, module)) throw new TRPCError({ code: "FORBIDDEN", message: `Your role cannot access the ${module.replace("_", " ")} module.` });
  if (enforceModuleSetting) {
    const settings = await getOrganizationModuleSettings(input.organizationId as number, input.propertyId as number);
    if (!isHotelModuleEnabled(settings, module, input.propertyId)) throw new TRPCError({ code: "FORBIDDEN", message: `The ${module.replace("_", " ")} module is disabled for this hotel scope.` });
  }
  return rows;
}

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    status: publicProcedure.query(() => getLocalSetupStatus()),
    setup: publicProcedure
      .input(z.object({
        username: z.string().trim().min(3).max(64).regex(/^[a-zA-Z0-9._-]+$/),
        name: z.string().trim().min(2).max(180),
        email: z.string().trim().email().max(320).optional(),
        password: z.string().min(12).max(128),
      }))
      .mutation(async ({ ctx, input }) => {
        if (!validatePasswordPolicy(input.password)) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Password must be at least 12 characters and include uppercase, lowercase, and a number." });
        }
        try {
          const userId = await createInitialAdmin(input);
          const token = await createSessionToken(userId);
          ctx.res.cookie(COOKIE_NAME, token, {
            ...getSessionCookieOptions(ctx.req),
            maxAge: SESSION_DURATION_MS,
          });
          return { success: true } as const;
        } catch (error) {
          if (error instanceof Error && error.message === "Initial administrator setup is already complete.") {
            throw new TRPCError({ code: "CONFLICT", message: error.message });
          }
          throw error;
        }
      }),
    login: publicProcedure
      .input(z.object({
        username: z.string().trim().min(1).max(64),
        password: z.string().min(1).max(128),
      }))
      .mutation(async ({ ctx, input }) => {
        const user = await authenticateLocalUser(input.username, input.password);
        if (!user) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid username or password, or the account is temporarily locked." });
        }
        const token = await createSessionToken(user.id);
        ctx.res.cookie(COOKIE_NAME, token, {
          ...getSessionCookieOptions(ctx.req),
          maxAge: SESSION_DURATION_MS,
        });
        return { success: true } as const;
      }),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  security: router({
    status: protectedProcedure.query(async ({ ctx }) => {
      const record = await getUserSecurity(ctx.user.id);
      return { configured: Boolean(record?.passwordHash), passwordChangedAt: record?.passwordChangedAt ?? null, lockedUntil: record?.lockedUntil ?? null };
    }),
    setPassword: protectedProcedure.input(z.object({ currentPassword: z.string().optional(), newPassword: z.string().min(12).max(128) })).mutation(async ({ ctx, input }) => {
      if (!validatePasswordPolicy(input.newPassword)) throw new TRPCError({ code: "BAD_REQUEST", message: "Password must be at least 12 characters and include uppercase, lowercase, and a number." });
      const record = await getUserSecurity(ctx.user.id);
      if (record?.passwordHash && (!input.currentPassword || !verifyPassword(input.currentPassword, record.passwordHash))) throw new TRPCError({ code: "FORBIDDEN", message: "Current password is incorrect." });
      await setUserPassword(ctx.user.id, input.newPassword);
      return { success: true } as const;
    }),
    requestReset: protectedProcedure.mutation(async ({ ctx }) => {
      const token = await createPasswordReset(ctx.user.id);
      return { success: true, token, expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString() } as const;
    }),
    resetWithToken: publicProcedure.input(z.object({ token: z.string().min(20).max(128), newPassword: z.string().min(12).max(128) })).mutation(async ({ input }) => {
      if (!validatePasswordPolicy(input.newPassword)) throw new TRPCError({ code: "BAD_REQUEST", message: "Password must be at least 12 characters and include uppercase, lowercase, and a number." });
      const success = await resetPasswordWithToken(input.token, input.newPassword);
      if (!success) throw new TRPCError({ code: "BAD_REQUEST", message: "This reset link is invalid or has expired." });
      return { success: true } as const;
    }),
  }),
  onboarding: router({
    createOrganization: protectedProcedure.input(z.object({ name: z.string().trim().min(2).max(180), slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(120), timezone: z.string().trim().min(1).max(64).default("UTC"), currency: z.string().trim().length(3).default("KES"), propertyName: z.string().trim().min(2).max(180), propertyCode: z.string().trim().min(2).max(32), rooms: z.number().int().positive().max(100000) })).mutation(async ({ ctx, input }) => {
      return createOrganizationWorkspace({ ...input, ownerUserId: ctx.user.id });
    }),
  }),
  organization: router({
    members: protectedProcedure.input(z.object({ organizationId: z.number().int().positive() })).query(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "administration");
      return getOrganizationMembers(input.organizationId);
    }),
    createUser: protectedProcedure
      .input(z.object({
        organizationId: z.number().int().positive(),
        propertyId: z.number().int().positive().optional(),
        username: z.string().trim().min(3).max(64).regex(/^[a-zA-Z0-9._-]+$/),
        name: z.string().trim().min(2).max(180),
        email: z.string().trim().email().max(320).optional(),
        password: z.string().min(12).max(128),
        role: z.enum(["group_admin", "group_operations", "property_manager", "front_desk", "housekeeping", "procurement", "finance", "pos", "viewer"]),
      }))
      .mutation(async ({ ctx, input }) => {
        await requireModuleScope(ctx.user.id, { organizationId: input.organizationId, propertyId: input.propertyId }, "administration");
        if (!input.propertyId) {
          const memberships = await getUserMemberships(ctx.user.id, input.organizationId);
          const canManageOrganization = memberships.some(
            ({ membership }) =>
              membership.propertyId === null &&
              membership.status === "active" &&
              ["owner", "group_admin", "group_operations"].includes(membership.role)
          );
          if (!canManageOrganization) {
            throw new TRPCError({ code: "FORBIDDEN", message: "Organization-wide accounts can only be created by an organization administrator." });
          }
        }
        if (!validatePasswordPolicy(input.password)) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Password must be at least 12 characters and include uppercase, lowercase, and a number." });
        }
        try {
          await createLocalHotelUser(input);
          return { success: true } as const;
        } catch (error) {
          if (error && typeof error === "object" && "code" in error && error.code === "ER_DUP_ENTRY") {
            throw new TRPCError({ code: "CONFLICT", message: "That username is already in use." });
          }
          throw error;
        }
      }),
    moduleSettings: protectedProcedure.input(z.object({ organizationId: z.number().int().positive(), propertyId: z.number().int().positive().optional() })).query(async ({ ctx, input }) => {
      await requireScope(ctx.user.id, input);
      return getOrganizationModuleSettings(input.organizationId, input.propertyId);
    }),
    updateModuleSetting: protectedProcedure.input(z.object({ organizationId: z.number().int().positive(), propertyId: z.number().int().positive().optional(), moduleKey: z.string().trim().min(2).max(64), enabled: z.boolean() })).mutation(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "administration", false);
      return upsertOrganizationModuleSetting({ ...input, enabled: input.enabled ? 1 : 0 });
    }),
    updateMembershipStatus: protectedProcedure.input(z.object({ organizationId: z.number().int().positive(), membershipId: z.number().int().positive(), status: z.enum(["active", "suspended"]) })).mutation(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, { organizationId: input.organizationId }, "administration");
      await updateMembershipStatus(input);
      return { success: true } as const;
    }),
    updateMembershipRole: protectedProcedure.input(z.object({ organizationId: z.number().int().positive(), membershipId: z.number().int().positive(), role: z.enum(["group_admin", "group_operations", "property_manager", "front_desk", "housekeeping", "procurement", "finance", "pos", "viewer"]) })).mutation(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, { organizationId: input.organizationId }, "administration");
      await updateMembershipRole(input);
      return { success: true } as const;
    }),
  }),
  hotel: router({
    context: protectedProcedure.input(scopeInput).query(async ({ ctx, input }) => {
      const [memberships, propertyRows] = await Promise.all([
        getUserMemberships(ctx.user.id, input.organizationId),
        getAccessibleProperties(ctx.user.id, input),
      ]);
      const uniqueProperties = Array.from(new Map(propertyRows.map((row) => [row.property.id, row])).values());
      return {
        memberships: memberships.map(({ membership, organization }) => ({
          id: membership.id,
          organizationId: membership.organizationId,
          organizationName: organization.name,
          plan: organization.plan,
          organizationStatus: organization.status,
          currency: organization.currency,
          role: membership.role,
          propertyId: membership.propertyId,
          status: membership.status,
        })),
        properties: uniqueProperties.map(({ property, role }) => ({ ...property, role })),
      };
    }),
    dashboard: protectedProcedure.input(scopeInput).query(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "overview");
      const [counts, finance] = await Promise.all([
        getDashboardCounts(ctx.user.id, input),
        getFinanceSummaryForScope(ctx.user.id, input),
      ]);
      return { counts, finance };
    }),
    rooms: protectedProcedure.input(scopeInput).query(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "rooms");
      return getRoomsForScope(ctx.user.id, input);
    }),
    reservations: protectedProcedure.input(scopeInput).query(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "front_desk");
      return getReservationsForScope(ctx.user.id, input);
    }),
    inventory: protectedProcedure.input(scopeInput).query(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "stores");
      return getInventoryForScope(ctx.user.id, input);
    }),
    purchaseOrders: protectedProcedure.input(scopeInput).query(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "procurement");
      return getPurchaseOrdersForScope(ctx.user.id, input);
    }),
    finance: protectedProcedure.input(scopeInput).query(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "finance");
      return getFinanceSummaryForScope(ctx.user.id, input);
    }),
    financeDetails: protectedProcedure.input(scopeInput).query(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "finance");
      return getFinanceDetailsForScope(ctx.user.id, input);
    }),
    posProducts: protectedProcedure.input(scopeInput).query(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "pos");
      return getPosProductsForScope(ctx.user.id, input);
    }),
    createPosProduct: protectedProcedure.input(z.object({ organizationId: z.number().int().positive(), propertyId: z.number().int().positive(), outlet: z.string().trim().min(2).max(80), sku: z.string().trim().min(2).max(48), name: z.string().trim().min(2).max(180), category: z.string().trim().min(2).max(80), price: z.string().regex(/^\\d+(\\.\\d{1,2})?$/) })).mutation(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "pos");
      return createPosProduct(input);
    }),
    posSales: protectedProcedure.input(scopeInput).query(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "pos");
      return getPosSalesForScope(ctx.user.id, input);
    }),
    posFolios: protectedProcedure.input(scopeInput).query(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "pos");
      return getOpenPosFoliosForScope(ctx.user.id, input);
    }),
    posSummary: protectedProcedure.input(scopeInput).query(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "pos");
      return getPosSummaryForScope(ctx.user.id, input);
    }),
    createGuestProfile: protectedProcedure.input(z.object({ organizationId: z.number().int().positive(), propertyId: z.number().int().positive().optional(), firstName: z.string().trim().min(1).max(80), lastName: z.string().trim().min(1).max(80), email: z.string().email().max(320).optional(), phone: z.string().max(40).optional(), preferences: z.string().max(2000).optional(), notes: z.string().max(4000).optional() })).mutation(async ({ ctx, input }) => {
      const accessible = await requireModuleScope(ctx.user.id, input, "front_desk");
      const propertyId = input.propertyId ?? accessible[0]?.property.id;
      if (!propertyId) throw new TRPCError({ code: "BAD_REQUEST", message: "A property is required for a guest profile." });
      await createGuestProfile({ ...input, propertyId });
      return { success: true } as const;
    }),
    createReservation: protectedProcedure.input(z.object({ organizationId: z.number().int().positive(), propertyId: z.number().int().positive(), roomId: z.number().int().positive().optional(), confirmationCode: z.string().trim().min(3).max(32), guestName: z.string().trim().min(2).max(160), guestEmail: z.string().email().max(320).optional(), roomType: z.string().trim().min(2).max(80), arrivalAt: z.coerce.date(), departureAt: z.coerce.date(), adults: z.number().int().min(1).max(20).default(1), children: z.number().int().min(0).max(20).default(0), totalAmount: z.string().regex(/^\\d+(\\.\\d{1,2})?$/).default("0.00") })).mutation(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "front_desk");
      await createReservation(input);
      return { success: true } as const;
    }),
    updateReservationStatus: protectedProcedure.input(z.object({ propertyId: z.number().int().positive(), reservationId: z.number().int().positive(), status: z.enum(["confirmed", "checked_in", "checked_out", "cancelled", "no_show"]) })).mutation(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "front_desk");
      await updateReservationStatus(input.reservationId, input.propertyId, input.status);
      return { success: true } as const;
    }),
    assignReservationRoom: protectedProcedure.input(z.object({ propertyId: z.number().int().positive(), reservationId: z.number().int().positive(), roomId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "front_desk");
      await assignReservationRoom(input.reservationId, input.propertyId, input.roomId);
      return { success: true } as const;
    }),
    updateRoomStatus: protectedProcedure.input(z.object({ propertyId: z.number().int().positive(), roomId: z.number().int().positive(), status: z.enum(["ready", "occupied", "dirty", "inspect", "in_service", "out_of_order"]), guestName: z.string().max(160).nullable().optional() })).mutation(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "housekeeping");
      await updateRoomStatus(input.roomId, input.propertyId, input.status, input.guestName);
      return { success: true } as const;
    }),
    createHousekeepingTask: protectedProcedure.input(z.object({ organizationId: z.number().int().positive(), propertyId: z.number().int().positive(), roomId: z.number().int().positive(), assignedToUserId: z.number().int().positive().optional(), taskType: z.enum(["cleaning", "inspection", "turndown", "maintenance"]).default("cleaning"), priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"), notes: z.string().max(4000).optional(), dueAt: z.coerce.date().optional() })).mutation(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "housekeeping");
      await createHousekeepingTask(input);
      return { success: true } as const;
    }),
    updateHousekeepingTask: protectedProcedure.input(z.object({ propertyId: z.number().int().positive(), taskId: z.number().int().positive(), status: z.enum(["queued", "in_progress", "completed", "blocked"]) })).mutation(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "housekeeping");
      await updateHousekeepingTask(input.taskId, input.propertyId, input.status);
      return { success: true } as const;
    }),
    createSupplier: protectedProcedure.input(z.object({ organizationId: z.number().int().positive(), name: z.string().trim().min(2).max(180), contactName: z.string().max(160).optional(), email: z.string().email().max(320).optional(), phone: z.string().max(40).optional() })).mutation(async ({ ctx, input }) => {
      const accessible = await requireModuleScope(ctx.user.id, input, "procurement");
      const organizationId = input.organizationId || accessible[0]?.property.organizationId;
      await createSupplier({ ...input, organizationId });
      return { success: true } as const;
    }),
    createPurchaseRequest: protectedProcedure.input(z.object({ organizationId: z.number().int().positive(), propertyId: z.number().int().positive(), itemName: z.string().trim().min(2).max(180), quantity: z.number().positive(), unit: z.string().max(24).default("unit"), reason: z.string().max(240).optional() })).mutation(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "procurement");
      await createPurchaseRequest({ ...input, requestedByUserId: ctx.user.id, quantity: input.quantity.toFixed(2) });
      return { success: true } as const;
    }),
    createPurchaseOrder: protectedProcedure.input(z.object({ organizationId: z.number().int().positive(), propertyId: z.number().int().positive(), supplierId: z.number().int().positive().optional(), number: z.string().trim().min(3).max(32), totalAmount: z.number().nonnegative(), expectedAt: z.coerce.date().optional() })).mutation(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "procurement");
      await createPurchaseOrder({ ...input, totalAmount: input.totalAmount.toFixed(2) });
      return { success: true } as const;
    }),
    receivePurchaseOrder: protectedProcedure.input(z.object({ organizationId: z.number().int().positive(), propertyId: z.number().int().positive(), purchaseOrderId: z.number().int().positive(), reference: z.string().max(96).optional() })).mutation(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "procurement");
      await receivePurchaseOrder({ ...input, receivedByUserId: ctx.user.id });
      return { success: true } as const;
    }),
    createInventoryMovement: protectedProcedure.input(z.object({ organizationId: z.number().int().positive(), propertyId: z.number().int().positive(), inventoryItemId: z.number().int().positive(), movementType: z.enum(["receipt", "issue", "transfer_in", "transfer_out", "adjustment"]), quantity: z.number().positive(), fromPropertyId: z.number().int().positive().optional(), toPropertyId: z.number().int().positive().optional(), reference: z.string().max(96).optional() })).mutation(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "stores");
      await createInventoryMovement({ ...input, quantity: input.quantity.toFixed(2), createdByUserId: ctx.user.id });
      return { success: true } as const;
    }),
    transferInventory: protectedProcedure.input(z.object({ organizationId: z.number().int().positive(), sourcePropertyId: z.number().int().positive(), targetPropertyId: z.number().int().positive(), inventoryItemId: z.number().int().positive(), quantity: z.number().positive(), reference: z.string().max(96).optional() })).mutation(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, { organizationId: input.organizationId, propertyId: input.sourcePropertyId }, "stores");
      await requireModuleScope(ctx.user.id, { organizationId: input.organizationId, propertyId: input.targetPropertyId }, "stores");
      await transferInventory({ ...input, quantity: input.quantity.toFixed(2), createdByUserId: ctx.user.id });
      return { success: true } as const;
    }),
    createExpense: protectedProcedure.input(z.object({ organizationId: z.number().int().positive(), propertyId: z.number().int().positive(), category: z.string().trim().min(2).max(80), description: z.string().trim().min(2).max(240), amount: z.number().positive(), incurredAt: z.coerce.date().optional() })).mutation(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "finance");
      await createExpense({ ...input, amount: input.amount.toFixed(2), incurredAt: input.incurredAt ?? new Date() });
      return { success: true } as const;
    }),
    postFolioCharge: protectedProcedure.input(z.object({ organizationId: z.number().int().positive(), propertyId: z.number().int().positive(), folioId: z.number().int().positive(), category: z.string().trim().min(2).max(80), description: z.string().trim().min(2).max(240), quantity: z.number().positive().default(1), amount: z.number().positive() })).mutation(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "finance");
      await postFolioCharge({ ...input, quantity: input.quantity.toFixed(2), amount: input.amount.toFixed(2), postedByUserId: ctx.user.id });
      return { success: true } as const;
    }),
    postFolioPayment: protectedProcedure.input(z.object({ organizationId: z.number().int().positive(), propertyId: z.number().int().positive(), folioId: z.number().int().positive(), method: z.enum(["cash", "card", "bank_transfer", "mobile_money", "other"]), reference: z.string().trim().max(96).optional(), amount: z.number().positive() })).mutation(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "finance");
      return postFolioPayment({ ...input, amount: input.amount.toFixed(2) });
    }),
    createPosSale: protectedProcedure.input(z.object({
      organizationId: z.number().int().positive(),
      propertyId: z.number().int().positive(),
      outlet: z.string().trim().min(2).max(80),
      paymentMethod: z.enum(["cash", "card", "mobile_money", "room_charge", "other"]),
      folioId: z.number().int().positive().optional(),
      items: z.array(z.object({
        productId: z.number().int().positive().optional(),
        name: z.string().trim().min(1).max(180).optional(),
        quantity: z.number().positive().max(99.99).refine((value) => Number.isInteger(value * 100), "Quantity supports at most two decimal places"),
        unitPrice: z.number().nonnegative().optional(),
      })).min(1).max(100),
    })).mutation(async ({ ctx, input }) => {
      await requireModuleScope(ctx.user.id, input, "pos");
      const items = input.items.map(({ productId, quantity }) => {
        if (!productId) throw new TRPCError({ code: "BAD_REQUEST", message: "Every POS item must reference an active catalog product." });
        return { productId, quantity };
      });
      return createPosSale({ ...input, items, createdByUserId: ctx.user.id });
    }),
    canAccess: protectedProcedure
      .input(z.object({ ...scopeInput.shape, module: z.string() }))
      .query(async ({ ctx, input }) => {
        const rows = await requireScope(ctx.user.id, input);
        const propertyRole = rows.find((row) => !input.propertyId || row.property.id === input.propertyId)?.role;
        const roleMap: Record<string, HotelRole> = {
          group_admin: "group_admin",
          group_operations: "group_admin",
          property_manager: "property_manager",
          front_desk: "front_desk",
          housekeeping: "housekeeping",
          pos: "pos_operator",
          procurement: "procurement",
          finance: "finance",
          owner: "group_admin",
          viewer: "finance",
        };
        const role = propertyRole ? roleMap[propertyRole] : undefined;
        return { allowed: Boolean(role && (input.module as HotelModule) && canAccessModule(role, input.module as HotelModule)), role: propertyRole ?? null };
      }),
  }),
});

export type AppRouter = typeof appRouter;
