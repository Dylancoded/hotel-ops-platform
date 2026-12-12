import { afterEach, describe, expect, it, vi } from "vitest";
import * as hotelDb from "./hotelDb";
import { TRPCError } from "@trpc/server";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import { canAccessModule, isHotelModuleEnabled } from "@shared/hotel";

function createContext(user: TrpcContext["user"]): TrpcContext {
  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("hotel access procedures", () => {
  it("includes the dedicated housekeeping module for housekeeping roles", () => {
    expect(canAccessModule("housekeeping", "housekeeping")).toBe(true);
    expect(canAccessModule("housekeeping", "finance")).toBe(false);
    expect(canAccessModule("housekeeping", "reports")).toBe(false);
  });
  it("requires authentication for hotel context", async () => {
    const caller = appRouter.createCaller(createContext(null));
    await expect(caller.hotel.context({})).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("returns an empty safe context when an authenticated user has no memberships", async () => {
    const caller = appRouter.createCaller(createContext({
      id: 42,
      email: "hotel@example.com",
      name: "Hotel Test User",
      loginMethod: "test",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    }));
    await expect(caller.hotel.context({})).resolves.toEqual({ memberships: [], properties: [] });
  });

  it("denies restricted direct reads for a housekeeping role", async () => {
    vi.spyOn(hotelDb, "getAccessibleProperties").mockResolvedValue([{
      property: { id: 7, organizationId: 9, name: "Housekeeping Test Hotel" },
      role: "housekeeping",
      membershipStatus: "active",
    }] as never);
    const caller = appRouter.createCaller(createContext({
      id: 42,
      email: "housekeeping@example.com",
      name: "Housekeeping User",
      loginMethod: "test",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    }));
    const scope = { organizationId: 9, propertyId: 7 };
    await expect(caller.hotel.finance(scope)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.hotel.financeDetails(scope)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.hotel.purchaseOrders(scope)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.hotel.inventory(scope)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.hotel.reservations(scope)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("requires stores access to both source and target properties for transfers", async () => {
    vi.spyOn(hotelDb, "getAccessibleProperties").mockResolvedValue([{
      property: { id: 7, organizationId: 9, name: "Source Hotel" },
      role: "procurement",
      membershipStatus: "active",
    }] as never);
    const caller = appRouter.createCaller(createContext({
      id: 42,
      email: "procurement@example.com",
      name: "Procurement User",
      loginMethod: "test",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    }));
    await expect(caller.hotel.transferInventory({ organizationId: 9, sourcePropertyId: 7, targetPropertyId: 8, inventoryItemId: 1, quantity: 2 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("guards folio settlement by finance access and validates positive amounts", async () => {
    vi.spyOn(hotelDb, "getAccessibleProperties").mockResolvedValue([{
      property: { id: 7, organizationId: 9, name: "Finance Test Hotel" },
      role: "finance",
      membershipStatus: "active",
    }] as never);
    const financeCaller = appRouter.createCaller(createContext({
      id: 42,
      email: "finance@example.com",
      name: "Finance User",
      loginMethod: "test",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    }));
    await expect(financeCaller.hotel.postFolioPayment({ organizationId: 9, propertyId: 7, folioId: 1, method: "cash", amount: 0 })).rejects.toMatchObject({ code: "BAD_REQUEST" });

    vi.restoreAllMocks();
    vi.spyOn(hotelDb, "getAccessibleProperties").mockResolvedValue([{
      property: { id: 7, organizationId: 9, name: "Housekeeping Test Hotel" },
      role: "housekeeping",
      membershipStatus: "active",
    }] as never);
    const housekeepingCaller = appRouter.createCaller(createContext({
      id: 43,
      email: "housekeeping2@example.com",
      name: "Housekeeping User",
      loginMethod: "test",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    }));
    await expect(housekeepingCaller.hotel.postFolioPayment({ organizationId: 9, propertyId: 7, folioId: 1, method: "cash", amount: 25 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("allows scoped users to read module settings and resolves property overrides", async () => {
    vi.spyOn(hotelDb, "getAccessibleProperties").mockResolvedValue([{
      property: { id: 7, organizationId: 9, name: "Operations Hotel" },
      role: "housekeeping",
      membershipStatus: "active",
    }] as never);
    vi.spyOn(hotelDb, "getOrganizationModuleSettings").mockResolvedValue([
      { id: 1, organizationId: 9, propertyId: null, moduleKey: "finance", enabled: 1 },
      { id: 2, organizationId: 9, propertyId: 7, moduleKey: "finance", enabled: 0 },
    ] as never);
    const caller = appRouter.createCaller(createContext({ id: 42, email: "settings@example.com", name: "Settings User", loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }));
    await expect(caller.organization.moduleSettings({ organizationId: 9, propertyId: 7 })).resolves.toHaveLength(2);
    expect(isHotelModuleEnabled([{ moduleKey: "finance", propertyId: null, enabled: 1 }, { moduleKey: "finance", propertyId: 7, enabled: 0 }], "finance", 7)).toBe(false);
    expect(isHotelModuleEnabled([{ moduleKey: "finance", propertyId: null, enabled: 1 }], "finance", 7)).toBe(true);
  });

  it("blocks a backend finance read when the selected module is disabled", async () => {
    vi.spyOn(hotelDb, "getAccessibleProperties").mockResolvedValue([{
      property: { id: 7, organizationId: 9, name: "Finance Hotel" },
      role: "finance",
      membershipStatus: "active",
    }] as never);
    vi.spyOn(hotelDb, "getOrganizationModuleSettings").mockResolvedValue([{ id: 3, organizationId: 9, propertyId: 7, moduleKey: "finance", enabled: 0 }] as never);
    const caller = appRouter.createCaller(createContext({ id: 42, email: "disabled@example.com", name: "Disabled Finance", loginMethod: "test", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }));
    await expect(caller.hotel.finance({ organizationId: 9, propertyId: 7 })).rejects.toMatchObject({ code: "FORBIDDEN", message: expect.stringContaining("disabled") });
  });

  it("fails closed when a user requests a property without access", async () => {
    const caller = appRouter.createCaller(createContext({
      id: 42,
      email: "hotel@example.com",
      name: "Hotel Test User",
      loginMethod: "test",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    }));
    await expect(caller.hotel.dashboard({ propertyId: 999999 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
