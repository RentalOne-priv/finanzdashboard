// Kennzahlen und Frühwarnsystem — abgeleitet aus den Projektions-Zeilen.
// Auch hier: reine Funktionen ohne Datenbank-Zugriff, damit alles testbar bleibt.

import { totalBudgetVariance } from "./budget";
import { addMonths, compareMonths, monthDiff, monthKeyFromDate } from "./month";
import type { MonthKey } from "./month";
import { recurringRevenueAmount } from "./projection";
import type { MonthRow } from "./projection";
import { INTERVAL_MONTHS } from "./types";
import type {
  ActualBalanceInput,
  BudgetInput,
  FixedCostInput,
  RecurringRevenueInput,
  ReserveSettings,
  VariableCostInput,
} from "./types";

export type TrafficLight = "GREEN" | "YELLOW" | "RED";

export interface Kpis {
  // Letzter erfasster Ist-Kontostand (null, wenn noch keiner existiert).
  lastActual: ActualBalanceInput | null;
  // Projizierter Endbestand in 3/6/12 Monaten (ab aktuellem Monat gerechnet).
  projected3mCents: number | null;
  projected6mCents: number | null;
  projected12mCents: number | null;
  // Ø Netto-Cashflow der nächsten 6 Projektionsmonate (negativ = Geld fließt ab).
  avgNetCents6m: number | null;
  // Netto-Burn-Rate: Ø monatlicher Netto-Abfluss (0, wenn im Schnitt Geld reinkommt).
  netBurnCents: number | null;
  // Gross-Burn-Rate: Ø monatliche Auszahlungen der nächsten 6 Monate (Kostenniveau).
  grossBurnCents: number | null;
  // Mindestreserve in Cent (aufgelöst aus den Einstellungen).
  reserveCents: number;
  // Erster Monat, dessen projizierter Endbestand unter der Reserve / unter 0 liegt.
  firstReserveBreachMonth: MonthKey | null;
  firstNegativeMonth: MonthKey | null;
  // Runway: volle Monate vom aktuellen Monat bis zur Unterschreitung (null = keine im Horizont).
  runwayToReserveMonths: number | null;
  runwayToZeroMonths: number | null;
  // Erster Monat mit nachhaltig positivem Netto-Cashflow (null = im Horizont nicht in Sicht).
  breakEvenMonth: MonthKey | null;
  // Default Alive/Dead: true = Bestand bleibt positiv und Break-even wird erreicht.
  defaultAlive: boolean;
  trafficLight: TrafficLight;
  message: string;
  // Optionale Business-KPIs.
  mrrCents: number | null;
  mrrGrowthPct: number | null;
  fixedCostCoveragePct: number | null;
  budgetVarianceCents: number | null;
  budgetVariancePct: number | null;
}

// Monatliches Äquivalent der aktuell aktiven Fixkosten (vierteljährlich ÷ 3 usw.).
// Grundlage für die Reserve-Variante "X Monatsfixkosten".
export function monthlyFixedCostEquivalentCents(fixedCosts: FixedCostInput[], month: MonthKey): number {
  return fixedCosts.reduce((sum, cost) => {
    const startMonth = monthKeyFromDate(cost.startDate);
    if (compareMonths(month, startMonth) < 0) return sum;
    if (cost.endDate && compareMonths(month, monthKeyFromDate(cost.endDate)) > 0) return sum;
    return sum + Math.round(cost.amountCents / INTERVAL_MONTHS[cost.interval]);
  }, 0);
}

export function resolveReserveCents(
  settings: ReserveSettings,
  fixedCosts: FixedCostInput[],
  currentMonth: MonthKey,
): number {
  if (settings.reserveMode === "MONTHS_OF_FIXED_COSTS") {
    const months = settings.reserveMonths ?? 0;
    return Math.round(months * monthlyFixedCostEquivalentCents(fixedCosts, currentMonth));
  }
  return settings.reserveAmountCents ?? 0;
}

const MONTH_LABEL_FORMAT = new Intl.DateTimeFormat("de-DE", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function monthLabel(month: MonthKey): string {
  const [year, m] = month.split("-").map(Number);
  return MONTH_LABEL_FORMAT.format(new Date(Date.UTC(year, m - 1, 1)));
}

function findFirstBreach(rows: MonthRow[], fromMonth: MonthKey, thresholdCents: number): MonthKey | null {
  for (const row of rows) {
    if (compareMonths(row.month, fromMonth) < 0) continue;
    if (row.endCents < thresholdCents) return row.month;
  }
  return null;
}

export interface KpiInput {
  rows: MonthRow[];
  actualBalances: ActualBalanceInput[];
  fixedCosts: FixedCostInput[];
  recurringRevenues: RecurringRevenueInput[];
  variableCosts: VariableCostInput[];
  budgets: BudgetInput[];
  settings: ReserveSettings;
  currentMonth: MonthKey;
}

// Erster Monat (≥ Startmonat), ab dem der Netto-Cashflow dauerhaft ≥ 0 bleibt.
function findBreakEvenMonth(rows: MonthRow[], fromMonth: MonthKey): MonthKey | null {
  const future = rows.filter((r) => compareMonths(r.month, fromMonth) >= 0);
  for (let i = 0; i < future.length; i++) {
    if (future.slice(i).every((r) => r.netCents >= 0)) return future[i].month;
  }
  return null;
}

export function computeKpis({
  rows,
  actualBalances,
  fixedCosts,
  recurringRevenues,
  variableCosts,
  budgets,
  settings,
  currentMonth,
}: KpiInput): Kpis {
  const lastActual =
    [...actualBalances].sort((a, b) => compareMonths(a.month, b.month)).at(-1) ?? null;

  const rowByMonth = new Map(rows.map((r) => [r.month, r]));
  const projectedAt = (offset: number): number | null =>
    rowByMonth.get(addMonths(currentMonth, offset))?.endCents ?? null;

  // Ø der nächsten 6 Monate NACH dem aktuellen Monat.
  const future6 = rows.filter(
    (r) => compareMonths(r.month, currentMonth) > 0 && monthDiff(currentMonth, r.month) <= 6,
  );
  const avgNetCents6m = future6.length > 0
    ? Math.round(future6.reduce((a, r) => a + r.netCents, 0) / future6.length)
    : null;
  const netBurnCents = avgNetCents6m === null ? null : Math.max(0, -avgNetCents6m);
  const grossBurnCents = future6.length > 0
    ? Math.round(future6.reduce((a, r) => a + r.outflowCents, 0) / future6.length)
    : null;

  const reserveCents = resolveReserveCents(settings, fixedCosts, currentMonth);
  const firstReserveBreachMonth = findFirstBreach(rows, currentMonth, reserveCents);
  const firstNegativeMonth = findFirstBreach(rows, currentMonth, 0);

  const runwayToReserveMonths =
    firstReserveBreachMonth === null ? null : monthDiff(currentMonth, firstReserveBreachMonth);
  const runwayToZeroMonths =
    firstNegativeMonth === null ? null : monthDiff(currentMonth, firstNegativeMonth);

  // Break-even & Default Alive/Dead.
  const breakEvenMonth = findBreakEvenMonth(rows, currentMonth);
  const defaultAlive =
    firstNegativeMonth === null &&
    breakEvenMonth !== null;

  // Business-KPIs.
  const mrrCents = recurringRevenues.reduce(
    (sum, r) => sum + (recurringRevenueAmount(r, currentMonth) ?? 0),
    0,
  );
  const prevMonth = addMonths(currentMonth, -1);
  const prevMrrCents = recurringRevenues.reduce(
    (sum, r) => sum + (recurringRevenueAmount(r, prevMonth) ?? 0),
    0,
  );
  const mrrGrowthPct =
    prevMrrCents > 0 ? Math.round(((mrrCents - prevMrrCents) / prevMrrCents) * 1000) / 10 : null;

  const monthlyFixedCents = monthlyFixedCostEquivalentCents(fixedCosts, currentMonth);
  const fixedCostCoveragePct =
    monthlyFixedCents > 0 ? Math.round((mrrCents / monthlyFixedCents) * 1000) / 10 : null;

  // Budget-Ist-Abweichung über Monate mit Ist-Werten (bis einschließlich aktueller Monat).
  const pastMonths = rows.map((r) => r.month).filter((m) => compareMonths(m, currentMonth) <= 0);
  const variance = totalBudgetVariance(pastMonths, { variableCosts, budgets });
  const hasVariance = variance.budgetCents > 0 || variance.actualCents > 0;

  // Ampel:
  //   ROT  — aktueller Bestand bereits unter der Reserve, oder der Bestand wird
  //          im Planungshorizont negativ.
  //   GELB — Reserve wird innerhalb der Vorwarnzeit unterschritten.
  //   GRÜN — sonst (Unterschreitung liegt weiter weg oder kommt gar nicht vor).
  const currentEnd = rowByMonth.get(currentMonth)?.endCents ?? lastActual?.amountCents ?? 0;
  let trafficLight: TrafficLight = "GREEN";
  if (currentEnd < reserveCents || firstNegativeMonth !== null) {
    trafficLight = "RED";
  } else if (runwayToReserveMonths !== null && runwayToReserveMonths <= settings.warningMonths) {
    trafficLight = "YELLOW";
  }

  let message: string;
  if (firstNegativeMonth !== null) {
    message = `Achtung: Der Kontostand wird im ${monthLabel(firstNegativeMonth)} voraussichtlich negativ.`;
  } else if (currentEnd < reserveCents) {
    message = "Achtung: Der aktuelle Kontostand liegt bereits unter der Mindestreserve.";
  } else if (firstReserveBreachMonth !== null) {
    message = `Die Mindestreserve wird voraussichtlich im ${monthLabel(firstReserveBreachMonth)} unterschritten.`;
  } else {
    message = "Im Planungshorizont wird die Mindestreserve voraussichtlich nicht unterschritten.";
  }

  return {
    lastActual,
    projected3mCents: projectedAt(3),
    projected6mCents: projectedAt(6),
    projected12mCents: projectedAt(12),
    avgNetCents6m,
    netBurnCents,
    grossBurnCents,
    reserveCents,
    firstReserveBreachMonth,
    firstNegativeMonth,
    runwayToReserveMonths,
    runwayToZeroMonths,
    breakEvenMonth,
    defaultAlive,
    trafficLight,
    message,
    mrrCents: mrrCents > 0 ? mrrCents : null,
    mrrGrowthPct,
    fixedCostCoveragePct,
    budgetVarianceCents: hasVariance ? variance.deviationCents : null,
    budgetVariancePct: hasVariance ? variance.deviationPct : null,
  };
}
