// Daten-Ladeschicht: liest alle Planungsdaten aus der Datenbank, wandelt sie in
// die schlichten Eingabe-Typen der Berechnungslogik um und liefert Projektion +
// Kennzahlen an die Seiten. Die Berechnung selbst passiert ausschließlich in
// src/lib/liquidity (rein, ohne DB) — hier wird nur geladen und übergeben.

import { computeKpis } from "@/lib/liquidity/kpis";
import type { Kpis } from "@/lib/liquidity/kpis";
import { monthKeyFromDate } from "@/lib/liquidity/month";
import type { MonthKey } from "@/lib/liquidity/month";
import { computeProjection } from "@/lib/liquidity/projection";
import type { MonthRow } from "@/lib/liquidity/projection";
import type {
  FixedCostInterval,
  PaymentDirection,
  ProjectionInput,
  ReserveMode,
  ReserveSettings,
} from "@/lib/liquidity/types";
import { prisma } from "./db";

// Einstellungen lesen; beim allerersten Aufruf wird der Default-Datensatz angelegt.
export async function getSettings() {
  const existing = await prisma.appSettings.findUnique({ where: { id: 1 } });
  if (existing) return existing;
  return prisma.appSettings.create({
    data: { id: 1, reserveMode: "FIXED_AMOUNT", reserveAmountCents: 0 },
  });
}

export interface LiquidityData {
  rows: MonthRow[];
  kpis: Kpis;
  currentMonth: MonthKey;
  settings: {
    reserveMode: ReserveMode;
    reserveAmountCents: number | null;
    reserveMonths: number | null;
    warningMonths: number;
    horizonMonths: number;
  };
}

export async function getLiquidityData(): Promise<LiquidityData> {
  const [actualBalances, fixedCosts, variableCosts, recurringRevenues, scheduledPayments, budgets, settings] =
    await Promise.all([
      prisma.actualBalance.findMany({ orderBy: { month: "asc" } }),
      prisma.fixedCost.findMany(),
      prisma.variableCost.findMany(),
      prisma.recurringRevenue.findMany(),
      prisma.scheduledPayment.findMany(),
      prisma.budget.findMany(),
      getSettings(),
    ]);

  const input: ProjectionInput = {
    actualBalances: actualBalances.map((b) => ({
      month: b.month,
      date: b.date,
      amountCents: b.amountCents,
    })),
    fixedCosts: fixedCosts.map((c) => ({
      name: c.name,
      amountCents: c.amountCents,
      interval: c.interval as FixedCostInterval,
      startDate: c.startDate,
      endDate: c.endDate,
      category: c.category,
    })),
    variableCosts: variableCosts.map((c) => ({
      month: c.month,
      category: c.category,
      amountCents: c.amountCents,
      isActual: c.isActual,
    })),
    recurringRevenues: recurringRevenues.map((r) => ({
      name: r.name,
      monthlyAmountCents: r.monthlyAmountCents,
      growthRatePercent: r.growthRatePercent,
      startDate: r.startDate,
      endDate: r.endDate,
    })),
    scheduledPayments: scheduledPayments.map((p) => ({
      name: p.name,
      amountCents: p.amountCents,
      direction: p.direction as PaymentDirection,
      dueDate: p.dueDate,
      category: p.category,
    })),
    budgets: budgets.map((b) => ({
      category: b.category,
      amountCents: b.amountCents,
      startMonth: b.startMonth,
      endMonth: b.endMonth,
    })),
  };

  const reserveSettings: ReserveSettings = {
    reserveMode: settings.reserveMode as ReserveMode,
    reserveAmountCents: settings.reserveAmountCents,
    reserveMonths: settings.reserveMonths,
    warningMonths: settings.warningMonths,
    horizonMonths: settings.horizonMonths,
  };

  const currentMonth = monthKeyFromDate(new Date());
  const rows = computeProjection(input, {
    currentMonth,
    horizonMonths: reserveSettings.horizonMonths,
  });
  const kpis = computeKpis({
    rows,
    actualBalances: input.actualBalances,
    fixedCosts: input.fixedCosts,
    recurringRevenues: input.recurringRevenues,
    variableCosts: input.variableCosts,
    budgets: input.budgets,
    settings: reserveSettings,
    currentMonth,
  });

  return {
    rows,
    kpis,
    currentMonth,
    settings: reserveSettings as LiquidityData["settings"],
  };
}
