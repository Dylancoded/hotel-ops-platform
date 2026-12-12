import { describe, expect, it } from "vitest";
import { hashPassword, validatePasswordPolicy, verifyPassword } from "./security";

describe("BTD password security", () => {
  it("enforces a strong password policy", () => {
    expect(validatePasswordPolicy("Short1A")).toBe(false);
    expect(validatePasswordPolicy("valid-password")).toBe(false);
    expect(validatePasswordPolicy("SecurePassword42")).toBe(true);
  });

  it("hashes and verifies passwords without exposing the original value", () => {
    const encoded = hashPassword("SecurePassword42");
    expect(encoded).toMatch(/^scrypt\$/);
    expect(encoded).not.toContain("SecurePassword42");
    expect(verifyPassword("SecurePassword42", encoded)).toBe(true);
    expect(verifyPassword("WrongPassword42", encoded)).toBe(false);
  });
});
