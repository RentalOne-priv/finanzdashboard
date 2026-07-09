// Kleine Helfer für Monats-Schlüssel im Format "JJJJ-MM" (z. B. "2026-07").
// Alle Datums-Berechnungen laufen über UTC, damit Zeitzonen keine Monatsgrenzen verschieben.

export type MonthKey = string;

const MONTH_KEY_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isValidMonthKey(value: string): boolean {
  return MONTH_KEY_REGEX.test(value);
}

export function monthKeyFromDate(date: Date): MonthKey {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function monthKeyToDate(month: MonthKey): Date {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m - 1, 1));
}

export function addMonths(month: MonthKey, n: number): MonthKey {
  const [year, m] = month.split("-").map(Number);
  const total = year * 12 + (m - 1) + n;
  const newYear = Math.floor(total / 12);
  const newMonth = (total % 12) + 1;
  return `${newYear}-${String(newMonth).padStart(2, "0")}`;
}

// Anzahl Monate von `from` bis `to` (positiv, wenn `to` später liegt).
export function monthDiff(from: MonthKey, to: MonthKey): number {
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

// Zero-gepaddete Schlüssel lassen sich als Strings korrekt vergleichen.
export function compareMonths(a: MonthKey, b: MonthKey): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function monthRange(start: MonthKey, count: number): MonthKey[] {
  return Array.from({ length: Math.max(0, count) }, (_, i) => addMonths(start, i));
}
