// Kern der Liquiditätsplanung: eine reine Funktion ohne Datenbank- oder UI-Bezug.
//
// Rechenregel pro Monat (Zahlungssicht, nicht Buchhaltung):
//   Anfangsbestand = Endbestand des Vormonats
//   + Einzahlungen   (Abo-Umsatz inkl. Wachstum, terminierte Eingänge)
//   − Auszahlungen   (fällige Fixkosten, variable Kosten, terminierte Ausgänge)
//   = Endbestand (projiziert)
//
// Plan/Ist-Abgleich: Ist für einen Monat ein tatsächlicher Kontostand erfasst,
// gilt dieser Ist-Wert als Endbestand des Monats und verankert die Kurve neu —
// die Folgemonate rechnen ab dem Ist-Wert weiter. Der rechnerische Endbestand
// bleibt zur Transparenz als `computedEndCents` erhalten (Abweichung sichtbar).

import { relevantCategories, resolveCategoryOutflow } from "./cost-resolution";
import type { OutflowSource } from "./cost-resolution";
import { addMonths, compareMonths, monthDiff, monthKeyFromDate, monthRange } from "./month";
import type { MonthKey } from "./month";
import type { ProjectionInput, RecurringRevenueInput } from "./types";

// isFixedCostDue lebt jetzt in cost-resolution.ts; hier re-exportiert für Bestandscode/Tests.
export { isFixedCostDue } from "./cost-resolution";

export type LineItemSource =
  | "RECURRING_REVENUE"
  | "SCHEDULED_IN"
  | "FIXED_COST"
  | "VARIABLE_COST"
  | "BUDGET"
  | "SCHEDULED_OUT";

export interface ProjectionLineItem {
  source: LineItemSource;
  name: string;
  category: string;
  amountCents: number; // immer positiv; Richtung ergibt sich aus source
}

export interface MonthRow {
  month: MonthKey;
  startCents: number;
  inflowCents: number;
  outflowCents: number;
  netCents: number;
  // Endbestand, mit dem der Folgemonat weiterrechnet (= Ist-Wert, falls verankert).
  endCents: number;
  // Rein rechnerischer Endbestand (Anfang + Netto) — zeigt die Plan/Ist-Abweichung.
  computedEndCents: number;
  isAnchored: boolean;
  anchorCents: number | null;
  items: ProjectionLineItem[];
}

export interface ProjectionOptions {
  // Aktueller Monat ("heute") — wird explizit übergeben, damit die Funktion rein bleibt.
  currentMonth: MonthKey;
  // Wie viele Monate ab dem aktuellen Monat nach vorn projiziert wird.
  horizonMonths: number;
}

// Abo-Umsatz im Monat `month`: Basisbetrag mit monatlichem Zinseszins-Wachstum
// ab dem Startmonat. Ergebnis auf ganze Cent gerundet.
export function recurringRevenueAmount(revenue: RecurringRevenueInput, month: MonthKey): number | null {
  const startMonth = monthKeyFromDate(revenue.startDate);
  if (compareMonths(month, startMonth) < 0) return null;
  if (revenue.endDate && compareMonths(month, monthKeyFromDate(revenue.endDate)) > 0) return null;
  const growth = revenue.growthRatePercent ?? 0;
  if (growth === 0) return revenue.monthlyAmountCents;
  const monthsSinceStart = monthDiff(startMonth, month);
  return Math.round(revenue.monthlyAmountCents * Math.pow(1 + growth / 100, monthsSinceStart));
}

// Von der Auflösungs-Quelle auf die Anzeige-Quelle des Line-Items abbilden.
const OUTFLOW_SOURCE_LABEL: Record<Exclude<OutflowSource, "NONE">, { source: LineItemSource; suffix: string }> = {
  ACTUAL: { source: "VARIABLE_COST", suffix: "(Ist)" },
  BUDGET: { source: "BUDGET", suffix: "(Budget)" },
  FIXED_COST: { source: "FIXED_COST", suffix: "(Fixkosten)" },
};

function buildMonthItems(input: ProjectionInput, month: MonthKey): ProjectionLineItem[] {
  const items: ProjectionLineItem[] = [];

  // Einzahlungen: wiederkehrender Umsatz + terminierte Eingänge.
  for (const revenue of input.recurringRevenues) {
    const amount = recurringRevenueAmount(revenue, month);
    if (amount !== null && amount !== 0) {
      items.push({ source: "RECURRING_REVENUE", name: revenue.name, category: "Umsatz", amountCents: amount });
    }
  }

  // Terminierte Zahlungen: Einzelereignisse, immer separat verrechnet (nicht Teil
  // der Kategorie-Priorität).
  for (const payment of input.scheduledPayments) {
    if (monthKeyFromDate(payment.dueDate) !== month) continue;
    items.push({
      source: payment.direction === "INCOMING" ? "SCHEDULED_IN" : "SCHEDULED_OUT",
      name: payment.name,
      category: payment.category,
      amountCents: payment.amountCents,
    });
  }

  // Wiederkehrende Auszahlungen: je Kategorie genau eine Quelle nach Rangfolge
  // (Ist > Budget > Fixkosten) — nie addiert.
  for (const category of relevantCategories(month, input)) {
    const { amountCents, source } = resolveCategoryOutflow(category, month, input);
    if (source === "NONE" || amountCents === 0) continue;
    const label = OUTFLOW_SOURCE_LABEL[source];
    items.push({
      source: label.source,
      name: `${category} ${label.suffix}`,
      category,
      amountCents,
    });
  }

  return items;
}

const INFLOW_SOURCES: ReadonlySet<LineItemSource> = new Set(["RECURRING_REVENUE", "SCHEDULED_IN"]);

// Berechnet die Monatszeilen der Projektion.
//
// Zeitraum: vom frühesten erfassten Ist-Kontostand (damit die Kurve mit einem
// echten Wert startet) bis `currentMonth + horizonMonths − 1`. Ohne Ist-Werte
// startet die Projektion im aktuellen Monat bei 0 € — die UI weist darauf hin,
// dass zuerst ein Kontostand erfasst werden sollte.
export function computeProjection(input: ProjectionInput, options: ProjectionOptions): MonthRow[] {
  const anchorsByMonth = new Map(input.actualBalances.map((b) => [b.month, b.amountCents]));

  const firstActualMonth = input.actualBalances
    .map((b) => b.month)
    .sort(compareMonths)[0];

  const startMonth =
    firstActualMonth && compareMonths(firstActualMonth, options.currentMonth) < 0
      ? firstActualMonth
      : options.currentMonth;
  const endMonth = addMonths(options.currentMonth, Math.max(1, options.horizonMonths) - 1);
  const months = monthRange(startMonth, monthDiff(startMonth, endMonth) + 1);

  const rows: MonthRow[] = [];
  let carry = 0; // Endbestand des Vormonats

  for (const [index, month] of months.entries()) {
    const items = buildMonthItems(input, month);
    const inflowCents = items
      .filter((i) => INFLOW_SOURCES.has(i.source))
      .reduce((sum, i) => sum + i.amountCents, 0);
    const outflowCents = items
      .filter((i) => !INFLOW_SOURCES.has(i.source))
      .reduce((sum, i) => sum + i.amountCents, 0);
    const netCents = inflowCents - outflowCents;

    const anchorCents = anchorsByMonth.get(month) ?? null;
    const isAnchored = anchorCents !== null;

    // Erster Monat mit Anker: Anfangsbestand unbekannt → Ist-Wert gilt für Anfang und Ende.
    const startCents = index === 0 && isAnchored ? anchorCents! : carry;
    const computedEndCents = index === 0 && isAnchored ? anchorCents! : startCents + netCents;
    const endCents = isAnchored ? anchorCents! : computedEndCents;

    rows.push({
      month,
      startCents,
      inflowCents,
      outflowCents,
      netCents,
      endCents,
      computedEndCents,
      isAnchored,
      anchorCents,
      items,
    });

    carry = endCents;
  }

  return rows;
}
