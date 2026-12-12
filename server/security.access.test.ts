import { describe, expect, it, afterEach, vi } from "vitest";
import * as hotelActions from "./hotelActions";
import * as hotelDb from "./hotelDb";
import * as security from "./security";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function createContext(user: TrpcContext["user"]): TrpcContext {
  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

const user: NonNullable<TrpcContext["user"]> = {
  id: 17,
  email: "admin@btd.test",
  name: "BTD Admin",
  loginMethod: "test",
  role: "user",
  createdAt: new Date(),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("BTD security and organization administration", () => {
  it("returns a one-time reset token and expiry to the authenticated requester", async () => {
    vi.spyOn(security, "createPasswordReset").mockResolvedValue("reset-token-for-btd-user-1234567890");
    const caller = appRouter.createCaller(createContext(user));
    const result = await caller.security.requestReset();
    expect(result.success).toBe(true);
    expect(result.token).toBe("reset-token-for-btd-user-1234567890");
    expect(new Date(result.expiresAt).getTime()).toBeGreaterThan(Date.now());
  });

  it("allows an administration-capable member to update a customer role", async () => {
    vi.spyOn(hotelDb, "getAccessibleProperties").mockResolvedValue([{
      property: { id: 4, organizationId: 12, name: "BTD Test Hotel" },
      role: "group_admin",
      membershipStatus: "active",
    }] as never);
    const updateRole = vi.spyOn(hotelActions, "updateMembershipRole").mockResolvedValue(undefined as never);
    const caller = appRouter.createCaller(createContext(user));
    await expect(caller.organization.updateMembershipRole({ organizationId: 12, membershipId: 31, role: "finance" })).resolves.toEqual({ success: true });
    expect(updateRole).toHaveBeenCalledWith({ organizationId: 12, membershipId: 31, role: "finance" });
  });

  it("forbids a housekeeping member from changing organization roles", async () => {
    vi.spyOn(hotelDb, "getAccessibleProperties").mockResolvedValue([{
      property: { id: 4, organizationId: 12, name: "BTD Test Hotel" },
      role: "housekeeping",
      membershipStatus: "active",
    }] as never);
    const caller = appRouter.createCaller(createContext(user));
    await expect(caller.organization.updateMembershipRole({ organizationId: 12, membershipId: 31, role: "finance" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("prevents property administrators from creating organization-wide accounts", async () => {
    vi.spyOn(hotelDb, "getAccessibleProperties").mockResolvedValue([{
      property: { id: 4, organizationId: 12, name: "BTD Test Hotel" },
      role: "group_admin",
      membershipStatus: "active",
    }] as never);
    vi.spyOn(hotelDb, "getUserMemberships").mockResolvedValue([{
      membership: { propertyId: 4, status: "active", role: "group_admin" },
    }] as never);
    const createUser = vi.spyOn(hotelActions, "createLocalHotelUser");
    const caller = appRouter.createCaller(createContext(user));

    await expect(caller.organization.createUser({
      organizationId: 12,
      username: "newuser",
      name: "New Hotel User",
      password: "SecurePassword42",
      role: "front_desk",
    })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(createUser).not.toHaveBeenCalled();
  });
});
