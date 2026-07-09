"use client";

// KPI-Kacheln: Kern-Liquiditäts-Kennzahlen immer sichtbar, optionale Business-KPIs
// hinter einem Umschalter — damit das Dashboard den „auf einen Blick"-Charakter behält.

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Kpis } from "@/lib/liquidity/kpis";
import { formatDate, formatEuro, formatEuroRounded, formatMonth, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

function runwayText(months: number | null, horizonMonths: number): string {
  if (months === null) return `> ${horizonMonths} Monate`;
  if (months === 0) return "bereits jetzt";
  return months === 1 ? "1 Monat" : `${months} Monate`;
}

export function KpiCards({ kpis, horizonMonths }: { kpis: Kpis; horizonMonths: number }) {
  const [showBusiness, setShowBusiness] = useState(false);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Aktueller Kontostand</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {kpis.lastActual ? formatEuro(kpis.lastActual.amountCents) : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {kpis.lastActual
              ? `Letzter Ist-Wert vom ${formatDate(kpis.lastActual.date)}`
              : "Noch kein Ist-Kontostand erfasst."}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Burn-Rate (netto / brutto)</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {kpis.netBurnCents === null
                ? "—"
                : kpis.netBurnCents === 0
                  ? "kein Abfluss"
                  : `${formatEuroRounded(kpis.netBurnCents)}/Mon.`}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Ø der nächsten 6 Monate. Brutto (nur Auszahlungen):{" "}
            {kpis.grossBurnCents === null ? "—" : `${formatEuroRounded(kpis.grossBurnCents)}/Mon.`}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Runway bis Mindestreserve</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {runwayText(kpis.runwayToReserveMonths, horizonMonths)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {kpis.firstReserveBreachMonth
              ? `Unterschreitung im ${formatMonth(kpis.firstReserveBreachMonth)}`
              : "Keine Unterschreitung im Horizont"}
            {" · bis 0 €: "}
            {runwayText(kpis.runwayToZeroMonths, horizonMonths)}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Projizierter Kontostand</CardDescription>
            <CardTitle className="sr-only">Projektion in 3, 6 und 12 Monaten</CardTitle>
          </CardHeader>
          <CardContent className="-mt-2 space-y-1.5 text-sm">
            {(
              [
                ["in 3 Monaten", kpis.projected3mCents],
                ["in 6 Monaten", kpis.projected6mCents],
                ["in 12 Monaten", kpis.projected12mCents],
              ] as const
            ).map(([label, cents]) => (
              <p key={label} className="flex items-baseline justify-between gap-2">
                <span className="text-xs text-muted-foreground">{label}</span>
                <span className="font-medium tabular-nums">
                  {cents === null ? "—" : formatEuroRounded(cents)}
                </span>
              </p>
            ))}
          </CardContent>
        </Card>
      </div>

      <div>
        <Button variant="ghost" size="sm" onClick={() => setShowBusiness((v) => !v)}>
          {showBusiness ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          Business-KPIs {showBusiness ? "ausblenden" : "anzeigen"}
        </Button>

        {showBusiness && (
          <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>MRR &amp; Wachstum</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {kpis.mrrCents === null ? "—" : formatEuroRounded(kpis.mrrCents)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Wiederkehrender Monatsumsatz.{" "}
                {kpis.mrrGrowthPct === null
                  ? "Wachstum: —"
                  : `Wachstum: ${formatPercent(kpis.mrrGrowthPct, { withSign: true })}/Monat`}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Fixkostendeckungsgrad</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {kpis.fixedCostCoveragePct === null ? "—" : formatPercent(kpis.fixedCostCoveragePct)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Anteil der Fixkosten, der durch wiederkehrende Einnahmen gedeckt ist.
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Budget-Ist-Abweichung</CardDescription>
                <CardTitle
                  className={cn(
                    "text-2xl tabular-nums",
                    kpis.budgetVarianceCents !== null &&
                      kpis.budgetVarianceCents > 0 &&
                      "text-[var(--status-critical)]",
                  )}
                >
                  {kpis.budgetVarianceCents === null
                    ? "—"
                    : `${kpis.budgetVarianceCents > 0 ? "+" : ""}${formatEuroRounded(kpis.budgetVarianceCents)}`}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Ist gegen Budget (bisherige Monate).{" "}
                {kpis.budgetVariancePct === null
                  ? ""
                  : `${formatPercent(kpis.budgetVariancePct, { withSign: true })} gegenüber Plan.`}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
