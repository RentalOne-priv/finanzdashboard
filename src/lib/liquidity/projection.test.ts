import { describe, expect, it } from "vitest";
import { computeProjection, isFixedCostDue, recurringRevenueAmount } from "./projection";
import type { FixedCostInput, ProjectionInput, RecurringRevenueInput } from "./types";

const emptyInput = (): ProjectionInput => ({
  actualBalances: [],
  fixedCosts: [],
  variableCosts: [],
  recurringRevenues: [],
  scheduledPayments: [],
  budgets: [],
});

describe("isFixedCostDue — Intervall-Fälligkeiten", () => {
  const base: Omit<FixedCostInput, "interval"> = {
    name: "Test",
    amountCents: 100_00,
    startDate: new Date("2026-01-01"),
    category: "Sonstiges",
  };

  it("monatlich: jeden Monat ab Start", () => {
    const cost: FixedCostInput = { ...base, interval: "MONTHLY" };
    expect(isFixedCostDue(cost, "2025-12")).toBe(false);
    expect(isFixedCostDue(cost, "2026-01")).toBe(true);
    expect(isFixedCostDue(cost, "2026-02")).toBe(true);
  });

  it("vierteljährlich ab Januar: Jan, Apr, Jul, Okt", () => {
    const cost: FixedCostInput = { ...base, interval: "QUARTERLY" };
    expect(isFixedCostDue(cost, "2026-01")).toBe(true);
    expect(isFixedCostDue(cost, "2026-02")).toBe(false);
    expect(isFixedCostDue(cost, "2026-04")).toBe(true);
    expect(isFixedCostDue(cost, "2026-07")).toBe(true);
    expect(isFixedCostDue(cost, "2026-10")).toBe(true);
    expect(isFixedCostDue(cost, "2027-01")).toBe(true);
  });

  it("halbjährlich und jährlich über Jahresgrenzen", () => {
    const semi: FixedCostInput = { ...base, interval: "SEMIANNUAL", startDate: new Date("2026-02-01") };
    expect(isFixedCostDue(semi, "2026-02")).toBe(true);
    expect(isFixedCostDue(semi, "2026-08")).toBe(true);
    expect(isFixedCostDue(semi, "2027-02")).toBe(true);
    expect(isFixedCostDue(semi, "2026-05")).toBe(false);

    const annual: FixedCostInput = { ...base, interval: "ANNUAL", startDate: new Date("2026-03-01") };
    expect(isFixedCostDue(annual, "2026-03")).toBe(true);
    expect(isFixedCostDue(annual, "2027-03")).toBe(true);
    expect(isFixedCostDue(annual, "2026-09")).toBe(false);
  });

  it("respektiert das Enddatum", () => {
    const cost: FixedCostInput = { ...base, interval: "MONTHLY", endDate: new Date("2026-06-30") };
    expect(isFixedCostDue(cost, "2026-06")).toBe(true);
    expect(isFixedCostDue(cost, "2026-07")).toBe(false);
  });
});

describe("recurringRevenueAmount — Wachstum als Zinseszins", () => {
  const revenue: RecurringRevenueInput = {
    name: "MRR",
    monthlyAmountCents: 10_000_00, // 10.000 €
    growthRatePercent: 5,
    startDate: new Date("2026-01-01"),
  };

  it("Startmonat = Basisbetrag, danach Zinseszins", () => {
    expect(recurringRevenueAmount(revenue, "2026-01")).toBe(10_000_00);
    expect(recurringRevenueAmount(revenue, "2026-02")).toBe(10_500_00);
    // 10.000 € × 1,05² = 11.025,00 €
    expect(recurringRevenueAmount(revenue, "2026-03")).toBe(11_025_00);
    // 12 Monate: × 1,05^12 ≈ 17.958,56 €
    expect(recurringRevenueAmount(revenue, "2027-01")).toBe(1_795_856);
  });

  it("vor Start und nach Ende: kein Umsatz", () => {
    expect(recurringRevenueAmount(revenue, "2025-12")).toBeNull();
    const limited: RecurringRevenueInput = { ...revenue, endDate: new Date("2026-03-31") };
    expect(recurringRevenueAmount(limited, "2026-03")).not.toBeNull();
    expect(recurringRevenueAmount(limited, "2026-04")).toBeNull();
  });

  it("ohne Wachstumsrate bleibt der Betrag konstant", () => {
    const flat: RecurringRevenueInput = { ...revenue, growthRatePercent: null };
    expect(recurringRevenueAmount(flat, "2027-06")).toBe(10_000_00);
  });
});

describe("Prioritätsregel Ist > Budget > Fixkosten (keine Doppelzählung)", () => {
  const fixedSoftware: FixedCostInput = {
    name: "Software-Abos",
    amountCents: 1_000_00,
    interval: "MONTHLY",
    startDate: new Date("2026-01-01"),
    category: "Software",
  };

  it("Budget schlägt Fixkosten derselben Kategorie — nur Budget zählt", () => {
    const input: ProjectionInput = {
      ...emptyInput(),
      actualBalances: [{ month: "2026-07", date: new Date("2026-07-01"), amountCents: 100_000_00 }],
      fixedCosts: [fixedSoftware],
      budgets: [{ category: "Software", amountCents: 1_500_00, startMonth: "2026-01", endMonth: null }],
    };
    const august = computeProjection(input, { currentMonth: "2026-07", horizonMonths: 3 }).find(
      (r) => r.month === "2026-08",
    )!;
    const softwareItems = august.items.filter((i) => i.category === "Software");
    expect(softwareItems).toHaveLength(1);
    expect(softwareItems[0].source).toBe("BUDGET");
    expect(august.outflowCents).toBe(1_500_00); // Budget, NICHT 1000 + 1500
  });

  it("Ist schlägt Budget derselben Kategorie", () => {
    const input: ProjectionInput = {
      ...emptyInput(),
      actualBalances: [{ month: "2026-07", date: new Date("2026-07-01"), amountCents: 100_000_00 }],
      variableCosts: [{ month: "2026-07", category: "Marketing", amountCents: 2_800_00, isActual: true }],
      budgets: [{ category: "Marketing", amountCents: 3_000_00, startMonth: "2026-01", endMonth: null }],
    };
    const july = computeProjection(input, { currentMonth: "2026-07", horizonMonths: 2 }).find(
      (r) => r.month === "2026-07",
    )!;
    const marketing = july.items.filter((i) => i.category === "Marketing");
    expect(marketing).toHaveLength(1);
    expect(marketing[0].source).toBe("VARIABLE_COST");
    expect(marketing[0].amountCents).toBe(2_800_00);
  });

  it("aufeinanderfolgende Zeitraum-Budgets derselben Kategorie: je Monat zählt das passende", () => {
    const input: ProjectionInput = {
      ...emptyInput(),
      actualBalances: [{ month: "2026-07", date: new Date("2026-07-01"), amountCents: 100_000_00 }],
      budgets: [
        { category: "Marketing", amountCents: 3_000_00, startMonth: "2026-01", endMonth: "2026-08" },
        { category: "Marketing", amountCents: 5_000_00, startMonth: "2026-09", endMonth: null },
      ],
    };
    const rows = computeProjection(input, { currentMonth: "2026-07", horizonMonths: 4 });
    expect(rows.find((r) => r.month === "2026-08")!.outflowCents).toBe(3_000_00);
    expect(rows.find((r) => r.month === "2026-09")!.outflowCents).toBe(5_000_00);
  });

  it("ohne Ist/Budget zählen die fälligen Fixkosten", () => {
    const input: ProjectionInput = {
      ...emptyInput(),
      actualBalances: [{ month: "2026-07", date: new Date("2026-07-01"), amountCents: 100_000_00 }],
      fixedCosts: [fixedSoftware],
    };
    const august = computeProjection(input, { currentMonth: "2026-07", horizonMonths: 3 }).find(
      (r) => r.month === "2026-08",
    )!;
    const software = august.items.filter((i) => i.category === "Software");
    expect(software).toHaveLength(1);
    expect(software[0].source).toBe("FIXED_COST");
    expect(software[0].amountCents).toBe(1_000_00);
  });
});

describe("computeProjection — Kernrechnung", () => {
  it("Anfangsbestand = Endbestand des Vormonats; Netto korrekt", () => {
    const input: ProjectionInput = {
      ...emptyInput(),
      actualBalances: [{ month: "2026-07", date: new Date("2026-07-31"), amountCents: 100_000_00 }],
      fixedCosts: [
        {
          name: "Gehälter",
          amountCents: 20_000_00,
          interval: "MONTHLY",
          startDate: new Date("2026-01-01"),
          category: "Personal",
        },
      ],
      recurringRevenues: [
        { name: "MRR", monthlyAmountCents: 8_000_00, growthRatePercent: null, startDate: new Date("2026-01-01") },
      ],
    };
    const rows = computeProjection(input, { currentMonth: "2026-07", horizonMonths: 4 });

    expect(rows.map((r) => r.month)).toEqual(["2026-07", "2026-08", "2026-09", "2026-10"]);

    const august = rows[1];
    expect(august.startCents).toBe(100_000_00); // Endbestand Juli (Anker)
    expect(august.inflowCents).toBe(8_000_00);
    expect(august.outflowCents).toBe(20_000_00);
    expect(august.netCents).toBe(-12_000_00);
    expect(august.endCents).toBe(88_000_00);

    const september = rows[2];
    expect(september.startCents).toBe(88_000_00);
    expect(september.endCents).toBe(76_000_00);
  });

  it("Ist-Kontostand verankert die Kurve neu (Plan/Ist-Abgleich)", () => {
    const input: ProjectionInput = {
      ...emptyInput(),
      actualBalances: [
        { month: "2026-05", date: new Date("2026-05-31"), amountCents: 50_000_00 },
        // Ist im Juni weicht vom Plan ab: rechnerisch wären es 40.000 €.
        { month: "2026-06", date: new Date("2026-06-30"), amountCents: 43_500_00 },
      ],
      fixedCosts: [
        {
          name: "Kosten",
          amountCents: 10_000_00,
          interval: "MONTHLY",
          startDate: new Date("2026-01-01"),
          category: "Sonstiges",
        },
      ],
    };
    const rows = computeProjection(input, { currentMonth: "2026-06", horizonMonths: 2 });

    const june = rows.find((r) => r.month === "2026-06")!;
    expect(june.computedEndCents).toBe(40_000_00); // Plan-Rechnung
    expect(june.endCents).toBe(43_500_00); // Ist gewinnt
    expect(june.isAnchored).toBe(true);

    const july = rows.find((r) => r.month === "2026-07")!;
    expect(july.startCents).toBe(43_500_00); // läuft ab Ist weiter
  });

  it("terminierte Zahlungen landen im Fälligkeitsmonat mit richtiger Richtung", () => {
    const input: ProjectionInput = {
      ...emptyInput(),
      actualBalances: [{ month: "2026-07", date: new Date("2026-07-01"), amountCents: 10_000_00 }],
      scheduledPayments: [
        {
          name: "Investoren-Tranche",
          amountCents: 100_000_00,
          direction: "INCOMING",
          dueDate: new Date("2026-09-15"),
          category: "Finanzierung",
        },
        {
          name: "Steuervorauszahlung",
          amountCents: 5_000_00,
          direction: "OUTGOING",
          dueDate: new Date("2026-09-10"),
          category: "Steuern",
        },
      ],
    };
    const rows = computeProjection(input, { currentMonth: "2026-07", horizonMonths: 4 });

    const august = rows.find((r) => r.month === "2026-08")!;
    expect(august.netCents).toBe(0);

    const september = rows.find((r) => r.month === "2026-09")!;
    expect(september.inflowCents).toBe(100_000_00);
    expect(september.outflowCents).toBe(5_000_00);
    expect(september.endCents).toBe(105_000_00);
  });

  it("ohne Ist-Kontostand startet die Projektion im aktuellen Monat bei 0", () => {
    const rows = computeProjection(emptyInput(), { currentMonth: "2026-07", horizonMonths: 3 });
    expect(rows).toHaveLength(3);
    expect(rows[0].month).toBe("2026-07");
    expect(rows[0].startCents).toBe(0);
  });

  it("Historie beginnt beim frühesten Ist-Wert", () => {
    const input: ProjectionInput = {
      ...emptyInput(),
      actualBalances: [
        { month: "2026-03", date: new Date("2026-03-31"), amountCents: 80_000_00 },
        { month: "2026-05", date: new Date("2026-05-31"), amountCents: 60_000_00 },
      ],
    };
    const rows = computeProjection(input, { currentMonth: "2026-07", horizonMonths: 18 });
    expect(rows[0].month).toBe("2026-03");
    expect(rows[0].startCents).toBe(80_000_00); // erster Monat: Anker gilt für Anfang und Ende
    expect(rows.at(-1)!.month).toBe("2027-12"); // 2026-07 + 17 Monate
  });
});
