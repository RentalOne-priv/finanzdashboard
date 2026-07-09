import { describe, expect, it } from "vitest";
import { computeKpis, monthlyFixedCostEquivalentCents, resolveReserveCents } from "./kpis";
import { computeProjection } from "./projection";
import type { FixedCostInput, ProjectionInput, ReserveSettings } from "./types";

const baseSettings: ReserveSettings = {
  reserveMode: "FIXED_AMOUNT",
  reserveAmountCents: 50_000_00,
  reserveMonths: null,
  warningMonths: 3,
  horizonMonths: 12,
};

// Szenario: 100.000 € Anker im Juli, danach konstant −10.000 € pro Monat.
// Reserve 50.000 € → Unterschreitung im Dezember (49.999… < 50.000? Nein:
// Aug 90k, Sep 80k, Okt 70k, Nov 60k, Dez 50k — nicht < 50k —, Jan 40k → Breach Januar).
function burnScenario(): ProjectionInput {
  return {
    actualBalances: [{ month: "2026-07", date: new Date("2026-07-31"), amountCents: 100_000_00 }],
    fixedCosts: [
      {
        name: "Kosten",
        amountCents: 10_000_00,
        interval: "MONTHLY",
        startDate: new Date("2026-01-01"),
        category: "Personal",
      },
    ],
    variableCosts: [],
    recurringRevenues: [],
    scheduledPayments: [],
    budgets: [],
  };
}

function kpisFor(input: ProjectionInput, settings: ReserveSettings, currentMonth = "2026-07") {
  const rows = computeProjection(input, { currentMonth, horizonMonths: settings.horizonMonths });
  return computeKpis({
    rows,
    actualBalances: input.actualBalances,
    fixedCosts: input.fixedCosts,
    recurringRevenues: input.recurringRevenues,
    variableCosts: input.variableCosts,
    budgets: input.budgets,
    settings,
    currentMonth,
  });
}

describe("monthlyFixedCostEquivalentCents / resolveReserveCents", () => {
  const fixedCosts: FixedCostInput[] = [
    { name: "Miete", amountCents: 2_000_00, interval: "MONTHLY", startDate: new Date("2026-01-01"), category: "Miete" },
    { name: "BG", amountCents: 300_00, interval: "QUARTERLY", startDate: new Date("2026-01-01"), category: "Versicherung" },
    { name: "D&O", amountCents: 1_200_00, interval: "ANNUAL", startDate: new Date("2026-02-01"), category: "Versicherung" },
    // Noch nicht aktiv im Juli 2026:
    { name: "Zukunft", amountCents: 9_999_00, interval: "MONTHLY", startDate: new Date("2027-01-01"), category: "Sonstiges" },
  ];

  it("rechnet Intervalle auf Monats-Äquivalente um und ignoriert inaktive Posten", () => {
    // 2.000 + 300/3 + 1.200/12 = 2.000 + 100 + 100 = 2.200 €
    expect(monthlyFixedCostEquivalentCents(fixedCosts, "2026-07")).toBe(2_200_00);
  });

  it("Reserve als X Monatsfixkosten", () => {
    const settings: ReserveSettings = {
      ...baseSettings,
      reserveMode: "MONTHS_OF_FIXED_COSTS",
      reserveMonths: 3,
    };
    expect(resolveReserveCents(settings, fixedCosts, "2026-07")).toBe(6_600_00);
  });

  it("Reserve als fester Betrag", () => {
    expect(resolveReserveCents(baseSettings, fixedCosts, "2026-07")).toBe(50_000_00);
  });
});

describe("computeKpis — Kennzahlen", () => {
  it("projizierte Bestände in 3/6/12 Monaten und Burn-Rate", () => {
    const kpis = kpisFor(burnScenario(), { ...baseSettings, horizonMonths: 13 });
    expect(kpis.lastActual?.amountCents).toBe(100_000_00);
    expect(kpis.projected3mCents).toBe(70_000_00);
    expect(kpis.projected6mCents).toBe(40_000_00);
    expect(kpis.projected12mCents).toBe(-20_000_00);
    expect(kpis.avgNetCents6m).toBe(-10_000_00);
    expect(kpis.netBurnCents).toBe(10_000_00);
  });

  it("findet Unterschreitungs-Monate und Runways", () => {
    const kpis = kpisFor(burnScenario(), { ...baseSettings, horizonMonths: 13 });
    // Endbestände: Jul 100k, Aug 90k … Dez 50k (nicht < 50k), Jan 40k
    expect(kpis.firstReserveBreachMonth).toBe("2027-01");
    expect(kpis.runwayToReserveMonths).toBe(6);
    // Negativ: Jun 2027 = −10k → erster Monat < 0 ist 2027-06? Jul 100k − 10k×11 = −10k
    expect(kpis.firstNegativeMonth).toBe("2027-06");
    expect(kpis.runwayToZeroMonths).toBe(11);
  });
});

describe("computeKpis — Ampel", () => {
  it("GRÜN: Unterschreitung weiter weg als die Vorwarnzeit", () => {
    const kpis = kpisFor(burnScenario(), { ...baseSettings, horizonMonths: 6 });
    // Breach (Jan 2027) liegt außerhalb des 6-Monats-Horizonts → keiner gefunden;
    // negativ wird der Bestand im Horizont auch nicht.
    expect(kpis.trafficLight).toBe("GREEN");
    expect(kpis.message).toContain("nicht unterschritten");
  });

  it("GELB: Reserve wird innerhalb der Vorwarnzeit unterschritten", () => {
    const kpis = kpisFor(burnScenario(), {
      ...baseSettings,
      horizonMonths: 8,
      warningMonths: 6, // Breach in 6 Monaten (Jan 2027) liegt in der Vorwarnzeit
    });
    expect(kpis.trafficLight).toBe("YELLOW");
    expect(kpis.message).toContain("Januar 2027");
  });

  it("ROT: Bestand wird im Horizont negativ", () => {
    const kpis = kpisFor(burnScenario(), { ...baseSettings, horizonMonths: 13 });
    expect(kpis.firstNegativeMonth).not.toBeNull();
    expect(kpis.trafficLight).toBe("RED");
    expect(kpis.message).toContain("negativ");
  });

  it("ROT: aktueller Bestand bereits unter der Reserve", () => {
    const input = burnScenario();
    input.actualBalances = [{ month: "2026-07", date: new Date("2026-07-31"), amountCents: 40_000_00 }];
    const kpis = kpisFor(input, { ...baseSettings, horizonMonths: 3 });
    expect(kpis.trafficLight).toBe("RED");
  });
});

describe("computeKpis — Gross-Burn, Break-even, Default Alive/Dead", () => {
  it("Gross-Burn = Ø Auszahlungen, Net-Burn = Ø Netto-Abfluss", () => {
    const kpis = kpisFor(burnScenario(), { ...baseSettings, horizonMonths: 13 });
    expect(kpis.grossBurnCents).toBe(10_000_00); // reine Auszahlungen
    expect(kpis.netBurnCents).toBe(10_000_00); // keine Einnahmen → Netto = Gross
  });

  it("Default Dead: nur Verbrennen, kein Break-even, wird negativ", () => {
    const kpis = kpisFor(burnScenario(), { ...baseSettings, horizonMonths: 13 });
    expect(kpis.breakEvenMonth).toBeNull();
    expect(kpis.defaultAlive).toBe(false);
  });

  it("Default Alive: Einnahmen wachsen über die Kosten → Break-even, nie negativ", () => {
    const input: ProjectionInput = {
      ...burnScenario(),
      // MRR startet knapp unter Kosten und wächst 15 %/Monat → holt die 10k Kosten ein.
      recurringRevenues: [
        {
          name: "MRR",
          monthlyAmountCents: 9_000_00,
          growthRatePercent: 15,
          startDate: new Date("2026-01-01"),
        },
      ],
    };
    const kpis = kpisFor(input, { ...baseSettings, horizonMonths: 13, reserveAmountCents: 0 });
    expect(kpis.breakEvenMonth).not.toBeNull();
    expect(kpis.firstNegativeMonth).toBeNull();
    expect(kpis.defaultAlive).toBe(true);
  });
});

describe("computeKpis — Business-KPIs", () => {
  const withRevenue = (): ProjectionInput => ({
    ...burnScenario(),
    recurringRevenues: [
      { name: "MRR", monthlyAmountCents: 10_000_00, growthRatePercent: 5, startDate: new Date("2026-01-01") },
    ],
  });

  it("MRR & MRR-Wachstum (Zinseszins 5 %)", () => {
    const kpis = kpisFor(withRevenue(), { ...baseSettings, horizonMonths: 6 });
    // Juli 2026 = 6 Monate nach Start: 10.000 × 1,05^6 ≈ 13.400,96 €
    expect(kpis.mrrCents).toBe(1_340_096);
    expect(kpis.mrrGrowthPct).toBe(5);
  });

  it("Fixkostendeckungsgrad = MRR ÷ Monats-Fixkosten", () => {
    // Fixkosten 10.000 €/Monat; MRR Juli ≈ 13.400,96 € → ~134 %
    const kpis = kpisFor(withRevenue(), { ...baseSettings, horizonMonths: 6 });
    expect(kpis.fixedCostCoveragePct).toBeCloseTo(134, 0);
  });

  it("Budget-Ist-Abweichung: Ist über Budget → positive Abweichung", () => {
    const input: ProjectionInput = {
      ...burnScenario(),
      variableCosts: [{ month: "2026-07", category: "Marketing", amountCents: 3_500_00, isActual: true }],
      budgets: [{ category: "Marketing", amountCents: 3_000_00, startMonth: "2026-07", endMonth: null }],
    };
    const kpis = kpisFor(input, { ...baseSettings, horizonMonths: 6 });
    expect(kpis.budgetVarianceCents).toBe(500_00); // 3.500 Ist − 3.000 Budget
    expect(kpis.budgetVariancePct).toBeCloseTo(16.7, 1);
  });
});
