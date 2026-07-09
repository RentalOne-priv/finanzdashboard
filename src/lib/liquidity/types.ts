// Zentrale Typen und gültige Werte für die Liquiditätslogik.
// Die "Enums" sind bewusst String-Konstanten (SQLite kennt keine Enums);
// Zod-Schemas in den Server Actions validieren gegen diese Listen.

import type { MonthKey } from "./month";

export const FIXED_COST_INTERVALS = [
  "MONTHLY",
  "QUARTERLY",
  "SEMIANNUAL",
  "ANNUAL",
] as const;
export type FixedCostInterval = (typeof FIXED_COST_INTERVALS)[number];

// Intervall-Länge in Monaten.
export const INTERVAL_MONTHS: Record<FixedCostInterval, number> = {
  MONTHLY: 1,
  QUARTERLY: 3,
  SEMIANNUAL: 6,
  ANNUAL: 12,
};

export const INTERVAL_LABELS: Record<FixedCostInterval, string> = {
  MONTHLY: "monatlich",
  QUARTERLY: "vierteljährlich",
  SEMIANNUAL: "halbjährlich",
  ANNUAL: "jährlich",
};

export const PAYMENT_DIRECTIONS = ["INCOMING", "OUTGOING"] as const;
export type PaymentDirection = (typeof PAYMENT_DIRECTIONS)[number];

export const RESERVE_MODES = ["FIXED_AMOUNT", "MONTHS_OF_FIXED_COSTS"] as const;
export type ReserveMode = (typeof RESERVE_MODES)[number];

// ---------------------------------------------------------------------------
// Eingaben der Projektion — bewusst schlichte Objekte (keine Prisma-Typen),
// damit die Berechnung ohne Datenbank testbar bleibt und eine spätere
// Finom-Anbindung nur diese Strukturen befüllen muss.
// ---------------------------------------------------------------------------

export interface ActualBalanceInput {
  month: MonthKey;
  date: Date;
  amountCents: number;
}

export interface FixedCostInput {
  name: string;
  amountCents: number;
  interval: FixedCostInterval;
  startDate: Date;
  endDate?: Date | null;
  category: string;
}

export interface VariableCostInput {
  month: MonthKey;
  category: string;
  amountCents: number;
  isActual: boolean;
}

export interface RecurringRevenueInput {
  name: string;
  monthlyAmountCents: number;
  growthRatePercent?: number | null;
  startDate: Date;
  endDate?: Date | null;
}

export interface ScheduledPaymentInput {
  name: string;
  amountCents: number;
  direction: PaymentDirection;
  dueDate: Date;
  category: string;
}

// Ein Budget: geplanter Betrag pro Monat für eine Kategorie über einen Zeitraum.
// endMonth = null heißt unbefristet. Zeiträume derselben Kategorie überschneiden
// sich nicht (wird beim Speichern validiert).
export interface BudgetInput {
  category: string;
  amountCents: number; // pro Monat
  startMonth: MonthKey;
  endMonth?: MonthKey | null;
}

export interface ReserveSettings {
  reserveMode: ReserveMode;
  reserveAmountCents?: number | null;
  reserveMonths?: number | null;
  warningMonths: number;
  horizonMonths: number;
}

export interface ProjectionInput {
  actualBalances: ActualBalanceInput[];
  fixedCosts: FixedCostInput[];
  variableCosts: VariableCostInput[];
  recurringRevenues: RecurringRevenueInput[];
  scheduledPayments: ScheduledPaymentInput[];
  budgets: BudgetInput[];
}
