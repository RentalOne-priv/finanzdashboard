// Detailseite eines Budgets: Stammdaten, Kennzahlen, Soll/Ist-Verlauf
// (Chart + Monatstabelle) und die zugeordneten Ist-Kosten mit Schnell-Erfassung.

import { notFound } from "next/navigation";
import { budgetCoversMonth, budgetVsActual, summarizeBudgetPeriod } from "@/lib/liquidity/budget";
import { addMonths, compareMonths, monthDiff, monthKeyFromDate, monthRange } from "@/lib/liquidity/month";
import { prisma } from "@/server/db";
import { BudgetDetailView } from "./view";
import type { IstEntry, MonthRowDto } from "./view";

export const dynamic = "force-dynamic";

export default async function BudgetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const budget = await prisma.budget.findUnique({ where: { id } });
  if (!budget) notFound();

  const [variableCosts, fixedCosts] = await Promise.all([
    prisma.variableCost.findMany({ where: { category: budget.category }, orderBy: { month: "desc" } }),
    prisma.fixedCost.findMany({ where: { category: budget.category } }),
  ]);

  const currentMonth = monthKeyFromDate(new Date());
  const budgetInput = {
    category: budget.category,
    amountCents: budget.amountCents,
    startMonth: budget.startMonth,
    endMonth: budget.endMonth,
  };
  const variableInputs = variableCosts.map((c) => ({
    month: c.month,
    category: c.category,
    amountCents: c.amountCents,
    isActual: c.isActual,
  }));

  const summary = summarizeBudgetPeriod(budgetInput, variableInputs, currentMonth);

  // Angezeigte Monate: der Budget-Zeitraum; bei unbefristeten Budgets bis
  // 6 Monate über den aktuellen Monat hinaus (mindestens 12 Monate ab Start).
  const displayEnd =
    budget.endMonth ??
    (compareMonths(addMonths(currentMonth, 5), addMonths(budget.startMonth, 11)) > 0
      ? addMonths(currentMonth, 5)
      : addMonths(budget.startMonth, 11));
  const months = monthRange(budget.startMonth, monthDiff(budget.startMonth, displayEnd) + 1);

  const rows: MonthRowDto[] = budgetVsActual(months, {
    variableCosts: variableInputs,
    budgets: [budgetInput],
  }).map((r) => ({
    month: r.month,
    budgetCents: r.budgetCents,
    actualCents: r.actualCents,
    deviationCents: r.deviationCents,
    deviationPct: r.deviationPct,
    isOverspent: r.isOverspent,
  }));

  // Ist-Einträge der Kategorie innerhalb des Budget-Zeitraums.
  const entries: IstEntry[] = variableCosts
    .filter((c) => c.isActual && budgetCoversMonth(budgetInput, c.month))
    .map((c) => ({ id: c.id, month: c.month, amountCents: c.amountCents, note: c.note }));

  return (
    <BudgetDetailView
      budget={{
        id: budget.id,
        name: budget.name,
        category: budget.category,
        amountCents: budget.amountCents,
        startMonth: budget.startMonth,
        endMonth: budget.endMonth,
        note: budget.note,
        overridesFixed: fixedCosts.length > 0,
        ...summary,
      }}
      rows={rows}
      entries={entries}
      currentMonth={currentMonth}
    />
  );
}
