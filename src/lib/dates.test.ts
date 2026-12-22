import { expect, it } from "vitest";
import { todayInMadrid } from "./dates";

it("gives the date in Madrid, not in UTC, in winter and in summer", () => {
  expect(todayInMadrid(new Date("2026-12-22T23:30:00Z"))).toBe("2026-12-23");
  expect(todayInMadrid(new Date("2026-07-01T22:30:00Z"))).toBe("2026-07-02");
  expect(todayInMadrid(new Date("2026-07-01T21:30:00Z"))).toBe("2026-07-01");
});
