// Budget-Übersicht: kleines Dashboard mit KPI-Kacheln und einer Karte pro
// Budget (Klick öffnet die Detailseite /budgets/[id]). Die Zusammenfassung je
// Budget rechnet die reine Funktion summarizeBudgetPeriod (getestet).

import { summarizeBudgetPeriod } from "@/lib/liquidity/budget";
import { monthKeyFromDate } from "@/lib/liquidity/month";
import { prisma } from "@/server/db";
import { BudgetsView } from "./view";
import type { BudgetCard, BudgetTiles } from "./view";

export const dynamic = "force-dynamic";

const STATUS_ORDER = { ACTIVE: 0, PLANNED: 1, ENDED: 2 } as const;

export default async function BudgetsPage() {
  const [budgets, variableCosts, fixedCosts] = await Promise.all([
    prisma.budget.findMany({ orderBy: [{ startMonth: "asc" }, { category: "asc" }] }),
    prisma.variableCost.findMany(),
    prisma.fixedCost.findMany(),
  ]);

  const currentMonth = monthKeyFromDate(new Date());
  const variableInputs = variableCosts.map((c) => ({
    month: c.month,
    category: c.category,
    amountCents: c.amountCents,
    isActual: c.isActual,
  }));
  const fixedCategories = new Set(fixedCosts.map((c) => c.category));

  const cards: BudgetCard[] = budgets
    .map((b) => {
      const summary = summarizeBudgetPeriod(
        { category: b.category, amountCents: b.amountCents, startMonth: b.startMonth, endMonth: b.endMonth },
        variableInputs,
        currentMonth,
      );
      return {
        id: b.id,
        name: b.name,
        category: b.category,
        amountCents: b.amountCents,
        startMonth: b.startMonth,
        endMonth: b.endMonth,
        note: b.note,
        overridesFixed: fixedCategories.has(b.category),
        ...summary,
      };
    })
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.startMonth.localeCompare(b.startMonth));

  const active = cards.filter((c) => c.status === "ACTIVE");
  const started = cards.filter((c) => c.status !== "PLANNED");
  const pastBudgetCents = started.reduce((sum, c) => sum + c.pastBudgetCents, 0);
  const pastDeviationCents = started.reduce((sum, c) => sum + c.pastDeviationCents, 0);

  const tiles: BudgetTiles = {
    activeCount: cards.filter((c) => c.status === "ACTIVE").length,
    plannedCount: cards.filter((c) => c.status === "PLANNED").length,
    endedCount: cards.filter((c) => c.status === "ENDED").length,
    overspentCount: cards.filter((c) => c.isOverspent).length,
    budgetedNowCents: active.reduce((sum, c) => sum + (c.currentBudgetCents ?? 0), 0),
    actualNowCents: active.reduce((sum, c) => sum + c.currentActualCents, 0),
    pastBudgetCents,
    pastDeviationCents,
    pastDeviationPct:
      pastBudgetCents > 0 ? Math.round((pastDeviationCents / pastBudgetCents) * 1000) / 10 : null,
  };

  return <BudgetsView cards={cards} tiles={tiles} currentMonth={currentMonth} />;
}
