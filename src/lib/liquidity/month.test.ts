import { describe, expect, it } from "vitest";
import { addMonths, compareMonths, isValidMonthKey, monthDiff, monthKeyFromDate, monthRange } from "./month";

describe("monthKeyFromDate", () => {
  it("bildet UTC-Datum auf JJJJ-MM ab", () => {
    expect(monthKeyFromDate(new Date("2026-07-09"))).toBe("2026-07");
    expect(monthKeyFromDate(new Date("2026-01-31"))).toBe("2026-01");
    expect(monthKeyFromDate(new Date("2026-12-01"))).toBe("2026-12");
  });
});

describe("addMonths", () => {
  it("addiert innerhalb eines Jahres", () => {
    expect(addMonths("2026-07", 3)).toBe("2026-10");
  });
  it("überschreitet Jahresgrenzen", () => {
    expect(addMonths("2026-11", 3)).toBe("2027-02");
    expect(addMonths("2026-01", -2)).toBe("2025-11");
  });
  it("addiert 0 Monate", () => {
    expect(addMonths("2026-07", 0)).toBe("2026-07");
  });
});

describe("monthDiff", () => {
  it("berechnet Abstände über Jahresgrenzen", () => {
    expect(monthDiff("2026-07", "2026-07")).toBe(0);
    expect(monthDiff("2026-07", "2027-01")).toBe(6);
    expect(monthDiff("2027-01", "2026-07")).toBe(-6);
  });
});

describe("compareMonths / monthRange / isValidMonthKey", () => {
  it("vergleicht Monats-Schlüssel korrekt", () => {
    expect(compareMonths("2026-09", "2026-10")).toBe(-1);
    expect(compareMonths("2027-01", "2026-12")).toBe(1);
    expect(compareMonths("2026-07", "2026-07")).toBe(0);
  });
  it("erzeugt fortlaufende Monatsbereiche", () => {
    expect(monthRange("2026-11", 4)).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
  });
  it("validiert Monats-Schlüssel", () => {
    expect(isValidMonthKey("2026-07")).toBe(true);
    expect(isValidMonthKey("2026-13")).toBe(false);
    expect(isValidMonthKey("2026-7")).toBe(false);
    expect(isValidMonthKey("Juli 2026")).toBe(false);
  });
});
