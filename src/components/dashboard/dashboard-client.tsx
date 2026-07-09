"use client";

// Client-Orchestrierung des Dashboards: hält Ansichts-Zustände (Zeitraum,
// Startmonat) und den für den Detail-Drawer ausgewählten Monat zentral, sodass
// Klicks auf Tabellenzeilen UND auf Chart-Datenpunkte denselben Monatsdetail öffnen.

import { useMemo, useState } from "react";
import { CashflowChart } from "@/components/dashboard/cashflow-chart";
import type { CashflowPoint } from "@/components/dashboard/cashflow-chart";
import { ControlBar } from "@/components/dashboard/control-bar";
import { CostStructureChart } from "@/components/dashboard/cost-structure-chart";
import type { CostCategorySlice } from "@/components/dashboard/cost-structure-chart";
import { KpiCards } from "@/components/dashboard/kpi-cards";
import { LiquidityChart } from "@/components/dashboard/liquidity-chart";
import type { LiquidityPoint } from "@/components/dashboard/liquidity-chart";
import { MonthDetail } from "@/components/dashboard/month-detail";
import { MonthTable } from "@/components/dashboard/month-table";
import { TrafficLightBanner } from "@/components/dashboard/traffic-light-banner";
import { formatMonthShort } from "@/lib/format";
import type { Kpis } from "@/lib/liquidity/kpis";
import { addMonths, compareMonths, monthDiff } from "@/lib/liquidity/month";
import type { MonthRow } from "@/lib/liquidity/projection";

const MAX_COST_SLICES = 8;
const RANGE_OPTIONS = [3, 6, 12, 18];

// Einstellungen, die das Dashboard fürs Rendern braucht (kommen aus der DB).
// Mindestreserve/Vorwarnzeit werden hier nur gelesen, gepflegt in Einstellungen.
export interface ControlSettings {
  reserveMode: string;
  reserveAmountCents: number | null;
  reserveMonths: number | null;
  warningMonths: number;
  horizonMonths: number;
}

interface Props {
  rows: MonthRow[];
  kpis: Kpis;
  currentMonth: string;
  settings: ControlSettings;
}

function toLiquidityPoints(rows: MonthRow[]): LiquidityPoint[] {
  const lastAnchored = rows.filter((r) => r.isAnchored).at(-1)?.month ?? null;
  return rows.map((row) => ({
    month: row.month,
    label: formatMonthShort(row.month),
    ist: row.isAnchored ? row.endCents / 100 : null,
    plan: lastAnchored === null || compareMonths(row.month, lastAnchored) >= 0 ? row.endCents / 100 : null,
    isAnchored: row.isAnchored,
  }));
}

function toCashflowPoints(rows: MonthRow[]): CashflowPoint[] {
  return rows.map((row) => ({
    month: row.month,
    label: formatMonthShort(row.month),
    einzahlungen: row.inflowCents / 100,
    auszahlungen: -row.outflowCents / 100,
    netto: row.netCents / 100,
  }));
}

function toCostStructure(rows: MonthRow[], currentMonth: string) {
  const next12 = rows.filter(
    (r) => compareMonths(r.month, currentMonth) >= 0 && monthDiff(currentMonth, r.month) < 12,
  );
  const byCategory = new Map<string, number>();
  let fixedCents = 0;
  let variableCents = 0;
  let budgetCents = 0;
  let scheduledCents = 0;

  for (const row of next12) {
    for (const item of row.items) {
      if (item.source === "RECURRING_REVENUE" || item.source === "SCHEDULED_IN") continue;
      byCategory.set(item.category, (byCategory.get(item.category) ?? 0) + item.amountCents);
      if (item.source === "FIXED_COST") fixedCents += item.amountCents;
      if (item.source === "VARIABLE_COST") variableCents += item.amountCents;
      if (item.source === "BUDGET") budgetCents += item.amountCents;
      if (item.source === "SCHEDULED_OUT") scheduledCents += item.amountCents;
    }
  }

  const sorted = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);
  const top = sorted.slice(0, MAX_COST_SLICES - 1);
  const restCents = sorted.slice(MAX_COST_SLICES - 1).reduce((sum, [, cents]) => sum + cents, 0);
  const slices: CostCategorySlice[] = top.map(([category, cents]) => ({ category, euros: cents / 100 }));
  if (restCents > 0) slices.push({ category: "Sonstige", euros: restCents / 100 });

  return {
    slices,
    fixedEuros: fixedCents / 100,
    variableEuros: variableCents / 100,
    budgetEuros: budgetCents / 100,
    scheduledEuros: scheduledCents / 100,
  };
}

function defaultRange(horizonMonths: number): number {
  return RANGE_OPTIONS.includes(horizonMonths) ? horizonMonths : 18;
}

export function DashboardClient({ rows, kpis, currentMonth, settings }: Props) {
  const [rangeMonths, setRangeMonths] = useState(() => defaultRange(settings.horizonMonths));
  const [startMonth, setStartMonth] = useState(() => rows[0]?.month ?? currentMonth);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);

  const endMonth = addMonths(currentMonth, rangeMonths);
  const visibleRows = useMemo(
    () =>
      rows.filter(
        (r) => compareMonths(r.month, startMonth) >= 0 && compareMonths(r.month, endMonth) <= 0,
      ),
    [rows, startMonth, endMonth],
  );

  const costStructure = useMemo(() => toCostStructure(rows, currentMonth), [rows, currentMonth]);
  const selectedRow = selectedMonth ? (rows.find((r) => r.month === selectedMonth) ?? null) : null;

  return (
    <div className="space-y-4">
      <TrafficLightBanner
        trafficLight={kpis.trafficLight}
        message={kpis.message}
        reserveCents={kpis.reserveCents}
        warningMonths={settings.warningMonths}
      />
      <ControlBar
        rangeMonths={rangeMonths}
        onRangeChange={setRangeMonths}
        startMonth={startMonth}
        onStartMonthChange={setStartMonth}
      />
      <KpiCards kpis={kpis} horizonMonths={settings.horizonMonths} />
      <LiquidityChart
        data={toLiquidityPoints(visibleRows)}
        reserveEuros={kpis.reserveCents / 100}
        breachMonth={kpis.firstReserveBreachMonth}
        negativeMonth={kpis.firstNegativeMonth}
        currentMonth={currentMonth}
        onSelectMonth={setSelectedMonth}
      />
      <div className="grid gap-4 xl:grid-cols-2">
        <CashflowChart data={toCashflowPoints(visibleRows)} onSelectMonth={setSelectedMonth} />
        <CostStructureChart
          slices={costStructure.slices}
          fixedEuros={costStructure.fixedEuros}
          variableEuros={costStructure.variableEuros + costStructure.budgetEuros}
          scheduledEuros={costStructure.scheduledEuros}
        />
      </div>
      <MonthTable rows={visibleRows} reserveCents={kpis.reserveCents} onSelectMonth={setSelectedMonth} />

      <MonthDetail
        row={selectedRow}
        reserveCents={kpis.reserveCents}
        onOpenChange={(open) => !open && setSelectedMonth(null)}
      />
    </div>
  );
}
