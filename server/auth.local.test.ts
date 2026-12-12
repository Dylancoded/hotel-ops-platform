import { afterEach, describe, expect, it, vi } from "vitest";
import * as localAuth from "./localAuth";
import { appRouter } from "./routers";
import { COOKIE_NAME } from "../shared/const";
import type { TrpcContext } from "./_core/context";

function createContext() {
  const cookies: Array<{
    name: string;
    value: string;
    options: Record<string, unknown>;
  }> = [];
  const ctx: TrpcContext = {
    user: null,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      cookie: (
        name: string,
        value: string,
        options: Record<string, unknown>
      ) => {
        cookies.push({ name, value, options });
      },
    } as TrpcContext["res"],
  };
  return { ctx, cookies };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("local authentication routes", () => {
  it("rejects weak first-admin passwords before database access", async () => {
    const createInitialAdmin = vi.spyOn(localAuth, "createInitialAdmin");
    const caller = appRouter.createCaller(createContext().ctx);

    await expect(
      caller.auth.setup({
        username: "hoteladmin",
        name: "Hotel Administrator",
        password: "weak-password",
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(createInitialAdmin).not.toHaveBeenCalled();
  });

  it("creates the first local session and sets its cookie", async () => {
    vi.spyOn(localAuth, "createInitialAdmin").mockResolvedValue(12);
    vi.spyOn(localAuth, "createSessionToken").mockResolvedValue("local-session");
    const { ctx, cookies } = createContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.auth.setup({
        username: "hoteladmin",
        name: "Hotel Administrator",
        password: "SecurePassword42",
      })
    ).resolves.toEqual({ success: true });

    expect(cookies).toHaveLength(1);
    expect(cookies[0]).toMatchObject({
      name: COOKIE_NAME,
      value: "local-session",
      options: { httpOnly: true, sameSite: "lax" },
    });
  });
});
