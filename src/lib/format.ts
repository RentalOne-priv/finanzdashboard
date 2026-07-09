// Deutsche Formatierung — zentral, damit überall dieselben Formate gelten.
// Beträge werden intern in Cent gerechnet; hier passiert die Umrechnung zur Anzeige.

const EURO_FORMAT = new Intl.NumberFormat("de-DE", {
  style: "currency",
  currency: "EUR",
});

const EURO_FORMAT_NO_DECIMALS = new Intl.NumberFormat("de-DE", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

const DATE_FORMAT = new Intl.DateTimeFormat("de-DE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

const MONTH_FORMAT = new Intl.DateTimeFormat("de-DE", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const MONTH_FORMAT_SHORT = new Intl.DateTimeFormat("de-DE", {
  month: "short",
  year: "2-digit",
  timeZone: "UTC",
});

export function formatEuro(cents: number): string {
  return EURO_FORMAT.format(cents / 100);
}

export function formatEuroRounded(cents: number): string {
  return EURO_FORMAT_NO_DECIMALS.format(cents / 100);
}

export function formatDate(date: Date): string {
  return DATE_FORMAT.format(date);
}

// Prozentwert mit deutschem Format und Vorzeichen (z. B. "+12,5 %", "−3 %").
export function formatPercent(value: number, options?: { withSign?: boolean }): string {
  const formatted = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 }).format(Math.abs(value));
  const sign = value < 0 ? "−" : options?.withSign ? "+" : "";
  return `${sign}${formatted} %`;
}

function monthToDate(month: string): Date {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m - 1, 1));
}

// "2026-07" → "Juli 2026"
export function formatMonth(month: string): string {
  return MONTH_FORMAT.format(monthToDate(month));
}

// "2026-07" → "Juli 26" (für Chart-Achsen)
export function formatMonthShort(month: string): string {
  return MONTH_FORMAT_SHORT.format(monthToDate(month));
}

// Deutsche Betragseingabe → Cent. Akzeptiert "1.234,56", "1234,56", "1234".
// Gibt null zurück, wenn die Eingabe kein gültiger Betrag ist.
export function parseEuroInput(value: string): number | null {
  const normalized = value
    .trim()
    .replace(/€/g, "")
    .replace(/\s/g, "")
    .replace(/\./g, "") // Tausenderpunkte entfernen
    .replace(",", "."); // Dezimalkomma → Punkt
  if (normalized === "" || !/^-?\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Math.round(parseFloat(normalized) * 100);
}

// Cent → Eingabefeld-Darstellung ("1234,56" ohne Tausenderpunkte, gut editierbar).
export function centsToInputValue(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}
