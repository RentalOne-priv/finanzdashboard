import { describe, expect, it } from "vitest";
import {
  budgetCoversMonth,
  budgetVsActual,
  resolveBudgetCents,
  summarizeBudgetPeriod,
  totalBudgetVariance,
} from "./budget";
import type { BudgetInput, VariableCostInput } from "./types";

// Zwei aufeinanderfolgende Marketing-Budgets + ein unbefristetes Reisekosten-Budget.
const budgets: BudgetInput[] = [
  { category: "Marketing", amountCents: 3_000_00, startMonth: "2026-07", endMonth: "2026-12" },
  { category: "Marketing", amountCents: 3_500_00, startMonth: "2027-01", endMonth: "2027-06" },
  { category: "Reisekosten", amountCents: 500_00, startMonth: "2026-08", endMonth: null },
];

describe("budgetCoversMonth", () => {
  it("innerhalb des Zeitraums (einschließlich Grenzen)", () => {
    expect(budgetCoversMonth(budgets[0], "2026-07")).toBe(true);
    expect(budgetCoversMonth(budgets[0], "2026-12")).toBe(true);
    expect(budgetCoversMonth(budgets[0], "2026-06")).toBe(false);
    expect(budgetCoversMonth(budgets[0], "2027-01")).toBe(false);
  });
  it("unbefristet: alles ab dem Startmonat", () => {
    expect(budgetCoversMonth(budgets[2], "2026-07")).toBe(false);
    expect(budgetCoversMonth(budgets[2], "2030-01")).toBe(true);
  });
});

describe("resolveBudgetCents", () => {
  it("liefert das Budget, dessen Zeitraum den Monat abdeckt", () => {
    expect(resolveBudgetCents("Marketing", "2026-12", budgets)).toBe(3_000_00);
    expect(resolveBudgetCents("Marketing", "2027-01", budgets)).toBe(3_500_00);
  });
  it("null vor dem Start, nach dem Ende und ohne Budget", () => {
    expect(resolveBudgetCents("Marketing", "2026-06", budgets)).toBeNull();
    expect(resolveBudgetCents("Marketing", "2027-07", budgets)).toBeNull();
    expect(resolveBudgetCents("Personal", "2026-08", budgets)).toBeNull();
  });
  it("bei (eigentlich verhinderter) Überlappung gewinnt das später startende Budget", () => {
    const overlapping: BudgetInput[] = [
      { category: "Marketing", amountCents: 3_000_00, startMonth: "2026-01", endMonth: null },
      { category: "Marketing", amountCents: 5_000_00, startMonth: "2026-09", endMonth: null },
    ];
    expect(resolveBudgetCents("Marketing", "2026-08", overlapping)).toBe(3_000_00);
    expect(resolveBudgetCents("Marketing", "2026-10", overlapping)).toBe(5_000_00);
  });
});

describe("budgetVsActual", () => {
  const variableCosts: VariableCostInput[] = [
    { month: "2026-08", category: "Marketing", amountCents: 3_400_00, isActual: true },
    { month: "2026-09", category: "Marketing", amountCents: 2_500_00, isActual: true },
  ];

  it("berechnet Abweichung in € und % und markiert Überschreitung", () => {
    const rows = budgetVsActual(["2026-08", "2026-09"], { variableCosts, budgets });
    const aug = rows.find((r) => r.category === "Marketing" && r.month === "2026-08")!;
    expect(aug.budgetCents).toBe(3_000_00);
    expect(aug.actualCents).toBe(3_400_00);
    expect(aug.deviationCents).toBe(400_00);
    expect(aug.deviationPct).toBeCloseTo(13.3, 1);
    expect(aug.isOverspent).toBe(true);

    const sep = rows.find((r) => r.category === "Marketing" && r.month === "2026-09")!;
    expect(sep.deviationCents).toBe(-500_00); // unter Budget
    expect(sep.isOverspent).toBe(false);
  });

  it("Gesamtabweichung summiert nur Monate mit Budget UND Ist", () => {
    const total = totalBudgetVariance(["2026-08", "2026-09"], { variableCosts, budgets });
    expect(total.budgetCents).toBe(6_000_00); // 2 × 3.000
    expect(total.actualCents).toBe(5_900_00); // 3.400 + 2.500
    expect(total.deviationCents).toBe(-100_00);
  });
});

describe("summarizeBudgetPeriod", () => {
  const budget: BudgetInput = {
    category: "Marketing",
    amountCents: 3_000_00,
    startMonth: "2026-07",
    endMonth: "2026-12",
  };
  const variableCosts: VariableCostInput[] = [
    // Vor dem Zeitraum — darf nicht zählen:
    { month: "2026-06", category: "Marketing", amountCents: 9_999_00, isActual: true },
    { month: "2026-07", category: "Marketing", amountCents: 3_200_00, isActual: true },
    { month: "2026-08", category: "Marketing", amountCents: 2_700_00, isActual: true },
    { month: "2026-09", category: "Marketing", amountCents: 1_000_00, isActual: true },
  ];

  it("Status: geplant / aktiv / abgelaufen", () => {
    expect(summarizeBudgetPeriod(budget, [], "2026-06").status).toBe("PLANNED");
    expect(summarizeBudgetPeriod(budget, [], "2026-07").status).toBe("ACTIVE");
    expect(summarizeBudgetPeriod(budget, [], "2027-01").status).toBe("ENDED");
  });

  it("trennt abgeschlossene Monate vom laufenden Monat", () => {
    const s = summarizeBudgetPeriod(budget, variableCosts, "2026-09");
    expect(s.monthsTotal).toBe(6);
    expect(s.pastMonths).toBe(2); // Juli + August
    expect(s.pastBudgetCents).toBe(6_000_00);
    expect(s.pastActualCents).toBe(5_900_00); // 3.200 + 2.700 — Juni zählt nicht
    expect(s.pastDeviationCents).toBe(-100_00);
    expect(s.currentBudgetCents).toBe(3_000_00);
    expect(s.currentActualCents).toBe(1_000_00);
    expect(s.isOverspent).toBe(false);
  });

  it("vor dem Start: keine abgeschlossenen Monate, kein aktuelles Budget", () => {
    const s = summarizeBudgetPeriod(budget, variableCosts, "2026-05");
    expect(s.pastMonths).toBe(0);
    expect(s.currentBudgetCents).toBeNull();
    expect(s.currentActualCents).toBe(0);
  });

  it("nach dem Ende: alle Zeitraum-Monate gelten als abgeschlossen", () => {
    const s = summarizeBudgetPeriod(budget, variableCosts, "2027-03");
    expect(s.pastMonths).toBe(6);
    expect(s.pastBudgetCents).toBe(18_000_00);
    expect(s.currentBudgetCents).toBeNull();
  });

  it("markiert Überschreitung im laufenden Monat", () => {
    const s = summarizeBudgetPeriod(
      budget,
      [{ month: "2026-07", category: "Marketing", amountCents: 3_600_00, isActual: true }],
      "2026-07",
    );
    expect(s.pastMonths).toBe(0);
    expect(s.currentActualCents).toBe(3_600_00);
    expect(s.isOverspent).toBe(true);
  });
});
