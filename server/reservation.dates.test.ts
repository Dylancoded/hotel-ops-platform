import { describe, expect, it } from "vitest";
import { buildDefaultReservationDates } from "../shared/reservation";

describe("buildDefaultReservationDates", () => {
  it("creates an overnight stay with departure after arrival", () => {
    const { arrivalAt, departureAt } = buildDefaultReservationDates("2026-08-26");

    expect(arrivalAt.toISOString()).toBe("2026-08-26T14:00:00.000Z");
    expect(departureAt.toISOString()).toBe("2026-08-27T11:00:00.000Z");
    expect(departureAt.getTime()).toBeGreaterThan(arrivalAt.getTime());
  });
});
