"use client";

// Budget-Dashboard: KPI-Kacheln oben, darunter eine Karte pro Budget.
// Ein Klick auf eine Karte öffnet die Detailseite; Anlegen über „Neues Budget".

import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FormDialog } from "@/components/forms/form-dialog";
import type { BudgetStatus } from "@/lib/liquidity/budget";
import { BUDGET_STATUS_LABELS } from "@/lib/liquidity/budget";
import { formatEuro, formatEuroRounded, formatMonth, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { saveBudget } from "@/server/actions";
import { BudgetFields } from "./budget-fields";

export interface BudgetCard {
  id: string;
  name: string;
  category: string;
  amountCents: number;
  startMonth: string;
  endMonth: string | null;
  note: string | null;
  overridesFixed: boolean;
  status: BudgetStatus;
  monthsTotal: number | null;
  currentBudgetCents: number | null;
  currentActualCents: number;
  pastMonths: number;
  pastBudgetCents: number;
  pastActualCents: number;
  pastDeviationCents: number;
  isOverspent: boolean;
}

export interface BudgetTiles {
  activeCount: number;
  plannedCount: number;
  endedCount: number;
  overspentCount: number;
  budgetedNowCents: number;
  actualNowCents: number;
  pastBudgetCents: number;
  pastDeviationCents: number;
  pastDeviationPct: number | null;
}

export function periodLabel(startMonth: string, endMonth: string | null, monthsTotal: number | null): string {
  if (endMonth === null) return `ab ${formatMonth(startMonth)} · unbefristet`;
  return `${formatMonth(startMonth)} – ${formatMonth(endMonth)} (${monthsTotal} Monate)`;
}

function SummaryTile({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "critical" | "good";
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{label}</CardDescription>
        <CardTitle
          className={cn(
            "text-2xl tabular-nums",
            tone === "critical" && "text-[var(--status-critical)]",
            tone === "good" && "text-[var(--status-good)]",
          )}
        >
          {value}
        </CardTitle>
      </CardHeader>
      {hint && <CardContent className="text-xs text-muted-foreground">{hint}</CardContent>}
    </Card>
  );
}

function StatusBadge({ status }: { status: BudgetStatus }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        status === "ACTIVE" && "border-[var(--status-good)]/50 text-[var(--status-good)]",
        status === "PLANNED" && "border-[var(--brand-cyan)]/50 text-[var(--brand-cyan)]",
        status === "ENDED" && "text-muted-foreground",
      )}
    >
      {BUDGET_STATUS_LABELS[status]}
    </Badge>
  );
}

// Fortschrittsbalken Ist gegen Budget (rot ab Überschreitung).
export function BudgetProgress({ actualCents, budgetCents }: { actualCents: number; budgetCents: number }) {
  const pct = budgetCents > 0 ? (actualCents / budgetCents) * 100 : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <div
        className={cn("h-full rounded-full", pct > 100 ? "bg-[var(--status-critical)]" : "bg-[var(--brand-cyan)]")}
        style={{ width: `${Math.min(100, pct)}%` }}
      />
    </div>
  );
}

export function BudgetsView({
  cards,
  tiles,
  currentMonth,
}: {
  cards: BudgetCard[];
  tiles: BudgetTiles;
  currentMonth: string;
}) {
  const deviationTone: "critical" | "good" | undefined =
    tiles.pastDeviationCents > 0 ? "critical" : tiles.pastDeviationCents < 0 ? "good" : undefined;

  return (
    <div className="space-y-4">
      {/* Überblick */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryTile
          label={`Budgetiert im ${formatMonth(currentMonth)}`}
          value={formatEuroRounded(tiles.budgetedNowCents)}
          hint={`${tiles.activeCount} aktive${tiles.activeCount === 1 ? "s" : ""} Budget${tiles.activeCount === 1 ? "" : "s"}`}
        />
        <SummaryTile
          label={`Ist im ${formatMonth(currentMonth)}`}
          value={formatEuroRounded(tiles.actualNowCents)}
          hint={
            tiles.budgetedNowCents > 0
              ? `${formatPercent((tiles.actualNowCents / tiles.budgetedNowCents) * 100)} des Monatsbudgets verbraucht`
              : "Keine aktiven Budgets im laufenden Monat."
          }
        />
        <SummaryTile
          label="Abweichung (abgeschlossene Monate)"
          value={`${tiles.pastDeviationCents > 0 ? "+" : ""}${formatEuroRounded(tiles.pastDeviationCents)}`}
          hint={
            tiles.pastDeviationPct === null
              ? "Noch keine abgeschlossenen Budget-Monate."
              : `${formatPercent(tiles.pastDeviationPct, { withSign: true })} gegenüber Plan.`
          }
          tone={deviationTone}
        />
        <SummaryTile
          label="Budgets"
          value={String(cards.length)}
          hint={`${tiles.activeCount} aktiv · ${tiles.plannedCount} geplant · ${tiles.endedCount} abgelaufen${
            tiles.overspentCount > 0 ? ` · ${tiles.overspentCount} überschritten` : ""
          }`}
          tone={tiles.overspentCount > 0 ? "critical" : undefined}
        />
      </div>

      {/* Budget-Karten */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">Alle Budgets</h2>
          <p className="text-sm text-muted-foreground">
            Ein Budget gilt pro Kategorie für einen Zeitraum (Betrag pro Monat). Karte anklicken für
            Details und Soll/Ist-Verlauf.
          </p>
        </div>
        <FormDialog
          title="Budget anlegen"
          action={saveBudget}
          trigger={
            <Button>
              <Plus className="h-4 w-4" /> Neues Budget
            </Button>
          }
        >
          <BudgetFields />
        </FormDialog>
      </div>

      {cards.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Noch keine Budgets angelegt. Lege mit „Neues Budget“ das erste an — z. B. ein
            Marketingbudget mit 3.000 € pro Monat.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map((card) => (
            <Link key={card.id} href={`/budgets/${card.id}`} className="group">
              <Card className="h-full transition-colors group-hover:border-[var(--brand-cyan)]/60">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <CardTitle className="text-base">{card.name}</CardTitle>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="secondary">{card.category}</Badge>
                        <StatusBadge status={card.status} />
                        {card.isOverspent && <Badge variant="destructive">überschritten</Badge>}
                      </div>
                    </div>
                    <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-2xl font-semibold tabular-nums">
                    {formatEuro(card.amountCents)}
                    <span className="text-sm font-normal text-muted-foreground"> /Monat</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {periodLabel(card.startMonth, card.endMonth, card.monthsTotal)}
                  </p>

                  {card.currentBudgetCents !== null && (
                    <div className="space-y-1.5">
                      <p className="flex items-baseline justify-between text-xs">
                        <span className="text-muted-foreground">{formatMonth(currentMonth)}</span>
                        <span className="font-medium tabular-nums">
                          {formatEuro(card.currentActualCents)}{" "}
                          <span className="font-normal text-muted-foreground">
                            von {formatEuro(card.currentBudgetCents)}
                          </span>
                        </span>
                      </p>
                      <BudgetProgress
                        actualCents={card.currentActualCents}
                        budgetCents={card.currentBudgetCents}
                      />
                    </div>
                  )}

                  {card.pastMonths > 0 && (
                    <p className="flex items-baseline justify-between text-xs">
                      <span className="text-muted-foreground">
                        Bisher ({card.pastMonths} Monat{card.pastMonths === 1 ? "" : "e"})
                      </span>
                      <span
                        className={cn(
                          "font-medium tabular-nums",
                          card.pastDeviationCents > 0
                            ? "text-[var(--status-critical)]"
                            : "text-[var(--status-good)]",
                        )}
                      >
                        {card.pastDeviationCents > 0 ? "+" : ""}
                        {formatEuro(card.pastDeviationCents)} ggü. Plan
                      </span>
                    </p>
                  )}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
