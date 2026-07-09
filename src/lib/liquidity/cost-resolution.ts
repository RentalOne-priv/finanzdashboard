// Auflösung der projizierten Auszahlung je Kategorie & Monat nach fester Rangfolge.
// Eigenes Modul (statt in projection.ts oder budget.ts), damit beide es nutzen
// können, ohne einen Import-Zyklus zu erzeugen. Reine Funktionen, keine DB/UI.

import { compareMonths, monthKeyFromDate } from "./month";
import type { MonthKey } from "./month";
import { INTERVAL_MONTHS } from "./types";
import type { BudgetInput, FixedCostInput, VariableCostInput } from "./types";

// Ist eine Fixkosten-Position im Monat `month` fällig?
// Fällig in jedem Monat, dessen Abstand zum Startmonat ein Vielfaches des
// Intervalls ist (z. B. vierteljährlich ab Januar → Jan, Apr, Jul, Okt).
export function isFixedCostDue(cost: FixedCostInput, month: MonthKey): boolean {
  const startMonth = monthKeyFromDate(cost.startDate);
  if (compareMonths(month, startMonth) < 0) return false;
  if (cost.endDate && compareMonths(month, monthKeyFromDate(cost.endDate)) > 0) return false;
  return monthDiffMod(startMonth, month, INTERVAL_MONTHS[cost.interval]);
}

function monthDiffMod(from: MonthKey, to: MonthKey, interval: number): boolean {
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  return ((ty - fy) * 12 + (tm - fm)) % interval === 0;
}

// Deckt der Zeitraum eines Budgets den Monat ab? (endMonth = null → unbefristet)
export function budgetCoversMonth(budget: BudgetInput, month: MonthKey): boolean {
  if (compareMonths(month, budget.startMonth) < 0) return false;
  if (budget.endMonth && compareMonths(month, budget.endMonth) > 0) return false;
  return true;
}

// Budget für Kategorie+Monat: das Budget, dessen Zeitraum den Monat abdeckt.
// Überschneidungen verhindert die Speicher-Validierung; falls doch vorhanden,
// gewinnt deterministisch das später startende Budget.
export function resolveBudgetCents(
  category: string,
  month: MonthKey,
  budgets: BudgetInput[],
): number | null {
  const covering = budgets.filter((b) => b.category === category && budgetCoversMonth(b, month));
  if (covering.length === 0) return null;
  return covering.reduce((a, b) => (compareMonths(a.startMonth, b.startMonth) >= 0 ? a : b))
    .amountCents;
}

// Summe der Ist-Variablekosten einer Kategorie in einem Monat (null = keine erfasst).
export function actualVariableCents(
  category: string,
  month: MonthKey,
  variableCosts: VariableCostInput[],
): number | null {
  const rows = variableCosts.filter((c) => c.isActual && c.category === category && c.month === month);
  if (rows.length === 0) return null;
  return rows.reduce((sum, c) => sum + c.amountCents, 0);
}

// Summe der in einem Monat fälligen Fixkosten einer Kategorie (0, wenn keine).
export function dueFixedCostCents(
  category: string,
  month: MonthKey,
  fixedCosts: FixedCostInput[],
): number {
  return fixedCosts
    .filter((c) => c.category === category && isFixedCostDue(c, month))
    .reduce((sum, c) => sum + c.amountCents, 0);
}

export type OutflowSource = "ACTUAL" | "BUDGET" | "FIXED_COST" | "NONE";

export interface CategoryResolutionInput {
  variableCosts: VariableCostInput[];
  budgets: BudgetInput[];
  fixedCosts: FixedCostInput[];
}

// Rangfolge (genau eine Quelle, nie addiert): (1) Ist, (2) Budget, (3) Fixkosten.
export function resolveCategoryOutflow(
  category: string,
  month: MonthKey,
  input: CategoryResolutionInput,
): { amountCents: number; source: OutflowSource } {
  const actual = actualVariableCents(category, month, input.variableCosts);
  if (actual !== null) return { amountCents: actual, source: "ACTUAL" };

  const budget = resolveBudgetCents(category, month, input.budgets);
  if (budget !== null) return { amountCents: budget, source: "BUDGET" };

  const fixed = dueFixedCostCents(category, month, input.fixedCosts);
  if (fixed > 0) return { amountCents: fixed, source: "FIXED_COST" };

  return { amountCents: 0, source: "NONE" };
}

// Alle in einem Monat relevanten wiederkehrenden Kosten-Kategorien:
// Vereinigung aus fälligen Fixkosten, Ist-Variablekosten und Budgets.
export function relevantCategories(month: MonthKey, input: CategoryResolutionInput): string[] {
  const set = new Set<string>();
  for (const c of input.fixedCosts) if (isFixedCostDue(c, month)) set.add(c.category);
  for (const c of input.variableCosts) if (c.isActual && c.month === month) set.add(c.category);
  for (const b of input.budgets) {
    if (budgetCoversMonth(b, month)) set.add(b.category);
  }
  return [...set];
}
