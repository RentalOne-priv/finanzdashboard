// Budget-vs-Ist-Vergleich — reine Funktionen ohne DB/UI.
// Die eigentliche Auflösung (welche Quelle bestimmt einen Monat) liegt in
// cost-resolution.ts, damit projection.ts und budget.ts sie zyklusfrei teilen.

import { addMonths, compareMonths, monthDiff, monthRange } from "./month";
import type { MonthKey } from "./month";
import { actualVariableCents, budgetCoversMonth, resolveBudgetCents } from "./cost-resolution";
import type { BudgetInput, VariableCostInput } from "./types";

export { resolveBudgetCents, actualVariableCents, budgetCoversMonth } from "./cost-resolution";

export interface BudgetVsActualRow {
  category: string;
  month: MonthKey;
  budgetCents: number | null;
  actualCents: number | null;
  deviationCents: number | null; // Ist − Budget (positiv = überschritten)
  deviationPct: number | null;
  isOverspent: boolean;
}

// Vergleicht Budget (Soll) gegen Ist je Kategorie/Monat über die gegebenen Monate.
// Berücksichtigt alle Kategorien, für die ein Budget existiert.
export function budgetVsActual(
  months: MonthKey[],
  input: { variableCosts: VariableCostInput[]; budgets: BudgetInput[] },
): BudgetVsActualRow[] {
  const categories = [...new Set(input.budgets.map((b) => b.category))];
  const rows: BudgetVsActualRow[] = [];

  for (const category of categories) {
    for (const month of months) {
      const budgetCents = resolveBudgetCents(category, month, input.budgets);
      const actualCents = actualVariableCents(category, month, input.variableCosts);
      if (budgetCents === null && actualCents === null) continue;

      const deviationCents =
        budgetCents !== null && actualCents !== null ? actualCents - budgetCents : null;
      const deviationPct =
        deviationCents !== null && budgetCents && budgetCents !== 0
          ? Math.round((deviationCents / budgetCents) * 1000) / 10
          : null;

      rows.push({
        category,
        month,
        budgetCents,
        actualCents,
        deviationCents,
        deviationPct,
        isOverspent: deviationCents !== null && deviationCents > 0,
      });
    }
  }

  return rows.sort((a, b) => a.category.localeCompare(b.category) || compareMonths(a.month, b.month));
}

// ---------------------------------------------------------------------------
// Zusammenfassung eines einzelnen Zeitraum-Budgets (für Karten und Detailseite).
// ---------------------------------------------------------------------------

export type BudgetStatus = "ACTIVE" | "PLANNED" | "ENDED";

export const BUDGET_STATUS_LABELS: Record<BudgetStatus, string> = {
  ACTIVE: "aktiv",
  PLANNED: "geplant",
  ENDED: "abgelaufen",
};

export interface BudgetPeriodSummary {
  status: BudgetStatus;
  // Gesamtlaufzeit in Monaten (null = unbefristet).
  monthsTotal: number | null;
  // Budget/Ist im aktuellen Monat (Budget null, wenn der Zeitraum ihn nicht abdeckt).
  currentBudgetCents: number | null;
  currentActualCents: number;
  // Abgeschlossene Monate des Zeitraums (vor dem aktuellen Monat):
  pastMonths: number;
  pastBudgetCents: number;
  pastActualCents: number;
  pastDeviationCents: number; // Ist − Soll (positiv = überschritten)
  isOverspent: boolean;
}

// Fasst ein Budget gegen die erfassten Ist-Kosten seiner Kategorie zusammen.
// "Bisher" zählt nur abgeschlossene Monate — der laufende Monat wird separat
// ausgewiesen, damit ein halb verbrauchtes Monatsbudget nicht als Abweichung erscheint.
export function summarizeBudgetPeriod(
  budget: BudgetInput,
  variableCosts: VariableCostInput[],
  currentMonth: MonthKey,
): BudgetPeriodSummary {
  const status: BudgetStatus =
    compareMonths(currentMonth, budget.startMonth) < 0
      ? "PLANNED"
      : budget.endMonth && compareMonths(currentMonth, budget.endMonth) > 0
        ? "ENDED"
        : "ACTIVE";

  const monthsTotal = budget.endMonth ? monthDiff(budget.startMonth, budget.endMonth) + 1 : null;

  const coversCurrent = budgetCoversMonth(budget, currentMonth);
  const currentBudgetCents = coversCurrent ? budget.amountCents : null;
  const currentActualCents = coversCurrent
    ? (actualVariableCents(budget.category, currentMonth, variableCosts) ?? 0)
    : 0;

  // Abgeschlossene Monate: vom Start bis zum früheren von (Vormonat, endMonth).
  const lastPast =
    budget.endMonth && compareMonths(budget.endMonth, addMonths(currentMonth, -1)) < 0
      ? budget.endMonth
      : addMonths(currentMonth, -1);
  const pastCount =
    compareMonths(lastPast, budget.startMonth) < 0 ? 0 : monthDiff(budget.startMonth, lastPast) + 1;
  const pastMonthKeys = monthRange(budget.startMonth, pastCount);
  const pastBudgetCents = budget.amountCents * pastCount;
  const pastActualCents = pastMonthKeys.reduce(
    (sum, m) => sum + (actualVariableCents(budget.category, m, variableCosts) ?? 0),
    0,
  );
  const pastDeviationCents = pastActualCents - pastBudgetCents;

  return {
    status,
    monthsTotal,
    currentBudgetCents,
    currentActualCents,
    pastMonths: pastCount,
    pastBudgetCents,
    pastActualCents,
    pastDeviationCents,
    isOverspent:
      pastDeviationCents > 0 ||
      (currentBudgetCents !== null && currentActualCents > currentBudgetCents),
  };
}

// Gesamtabweichung über einen Zeitraum: nur Monate mit Budget UND Ist.
export function totalBudgetVariance(
  months: MonthKey[],
  input: { variableCosts: VariableCostInput[]; budgets: BudgetInput[] },
): { budgetCents: number; actualCents: number; deviationCents: number; deviationPct: number | null } {
  let budgetSum = 0;
  let actualSum = 0;
  for (const row of budgetVsActual(months, input)) {
    if (row.budgetCents === null || row.actualCents === null) continue;
    budgetSum += row.budgetCents;
    actualSum += row.actualCents;
  }
  const deviationCents = actualSum - budgetSum;
  const deviationPct = budgetSum !== 0 ? Math.round((deviationCents / budgetSum) * 1000) / 10 : null;
  return { budgetCents: budgetSum, actualCents: actualSum, deviationCents, deviationPct };
}
