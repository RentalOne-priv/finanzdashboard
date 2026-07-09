"use client";

// Detailansicht eines Budgets: Kopf mit Bearbeiten/Löschen, Kennzahlen-Kacheln,
// Soll/Ist-Chart und -Monatstabelle sowie die zugeordneten Ist-Kosten inklusive
// Schnell-Erfassung (schreibt in dieselbe Tabelle wie die Seite „Variable Kosten").

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Pencil, Plus } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip } from "@/components/ui/chart";
import type { ChartConfig } from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DeleteButton } from "@/components/forms/delete-button";
import { FormDialog, useFormValues } from "@/components/forms/form-dialog";
import { MonthPicker } from "@/components/forms/month-picker";
import type { BudgetStatus } from "@/lib/liquidity/budget";
import { BUDGET_STATUS_LABELS } from "@/lib/liquidity/budget";
import {
  centsToInputValue,
  formatEuro,
  formatMonth,
  formatMonthShort,
  formatPercent,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { deleteBudget, deleteVariableCost, saveBudget, saveVariableCost } from "@/server/actions";
import { BudgetFields } from "../budget-fields";
import { BudgetProgress, periodLabel } from "../view";

export interface BudgetDetail {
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

export interface MonthRowDto {
  month: string;
  budgetCents: number | null;
  actualCents: number | null;
  deviationCents: number | null;
  deviationPct: number | null;
  isOverspent: boolean;
}

export interface IstEntry {
  id: string;
  month: string;
  amountCents: number;
  note: string | null;
}

const chartConfig = {
  budget: { label: "Budget (Soll)", color: "var(--brand-cyan)" },
  ist: { label: "Ist", color: "var(--foreground)" },
} satisfies ChartConfig;

function euroAxis(value: number): string {
  return `${Math.round(value / 1000).toLocaleString("de-DE")} T€`;
}

// Felder für die Schnell-Erfassung von Ist-Kosten — Kategorie ist fest das Budget.
function IstFields({ category, currentMonth, initial }: { category: string; currentMonth: string; initial?: IstEntry }) {
  const values = useFormValues();
  return (
    <>
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="category" value={category} />
      <input type="hidden" name="isActual" value="on" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="ist-month">Monat</Label>
          <MonthPicker id="ist-month" name="month" defaultValue={values.month ?? initial?.month ?? currentMonth} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ist-amount">Betrag (€)</Label>
          <Input
            id="ist-amount"
            name="amount"
            inputMode="decimal"
            placeholder="z. B. 3.000,00"
            defaultValue={values.amount ?? (initial ? centsToInputValue(initial.amountCents) : "")}
            required
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="ist-note">Notiz (optional)</Label>
        <Input id="ist-note" name="note" defaultValue={values.note ?? initial?.note ?? ""} />
      </div>
      <p className="text-xs text-muted-foreground">
        Wird als Ist-Kosten der Kategorie „{category}“ gespeichert und erscheint auch auf der Seite
        „Variable Kosten“.
      </p>
    </>
  );
}

export function BudgetDetailView({
  budget,
  rows,
  entries,
  currentMonth,
}: {
  budget: BudgetDetail;
  rows: MonthRowDto[];
  entries: IstEntry[];
  currentMonth: string;
}) {
  const router = useRouter();

  const chartData = rows.map((r) => ({
    label: formatMonthShort(r.month),
    budget: (r.budgetCents ?? 0) / 100,
    ist: (r.actualCents ?? 0) / 100,
  }));

  const restCents =
    budget.currentBudgetCents !== null ? budget.currentBudgetCents - budget.currentActualCents : null;

  return (
    <div className="space-y-4">
      {/* Kopf */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <Link
            href="/budgets"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Alle Budgets
          </Link>
          <h1 className="text-2xl font-semibold">{budget.name}</h1>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary">{budget.category}</Badge>
            <Badge variant="outline">{BUDGET_STATUS_LABELS[budget.status]}</Badge>
            {budget.isOverspent && <Badge variant="destructive">überschritten</Badge>}
            {budget.overridesFixed && <Badge variant="outline">überschreibt Fixkosten</Badge>}
          </div>
          {budget.note && <p className="text-sm text-muted-foreground">{budget.note}</p>}
        </div>
        <div className="flex gap-2">
          <FormDialog
            title="Budget bearbeiten"
            action={saveBudget}
            trigger={
              <Button variant="outline">
                <Pencil className="h-4 w-4" /> Bearbeiten
              </Button>
            }
          >
            <BudgetFields initial={budget} />
          </FormDialog>
          <DeleteButton
            action={deleteBudget.bind(null, budget.id)}
            itemLabel={budget.name}
            onSuccess={() => router.push("/budgets")}
          />
        </div>
      </div>

      {/* Kennzahlen */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Budget pro Monat</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{formatEuro(budget.amountCents)}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {periodLabel(budget.startMonth, budget.endMonth, budget.monthsTotal)}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Aktueller Monat ({formatMonth(currentMonth)})</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {budget.currentBudgetCents === null ? "—" : formatEuro(budget.currentActualCents)}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-muted-foreground">
            {budget.currentBudgetCents === null ? (
              "Der Zeitraum deckt den aktuellen Monat nicht ab."
            ) : (
              <>
                <span>
                  von {formatEuro(budget.currentBudgetCents)} budgetiert · Rest{" "}
                  {formatEuro(restCents ?? 0)}
                </span>
                <BudgetProgress
                  actualCents={budget.currentActualCents}
                  budgetCents={budget.currentBudgetCents}
                />
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Abweichung bisher</CardDescription>
            <CardTitle
              className={cn(
                "text-2xl tabular-nums",
                budget.pastMonths > 0 &&
                  (budget.pastDeviationCents > 0
                    ? "text-[var(--status-critical)]"
                    : "text-[var(--status-good)]"),
              )}
            >
              {budget.pastMonths === 0
                ? "—"
                : `${budget.pastDeviationCents > 0 ? "+" : ""}${formatEuro(budget.pastDeviationCents)}`}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {budget.pastMonths === 0
              ? "Noch keine abgeschlossenen Monate im Zeitraum."
              : `Ist ${formatEuro(budget.pastActualCents)} gegen Soll ${formatEuro(budget.pastBudgetCents)} in ${budget.pastMonths} abgeschlossenen Monat${budget.pastMonths === 1 ? "" : "en"}.`}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Gesamtvolumen</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {budget.monthsTotal === null ? "unbefristet" : formatEuro(budget.amountCents * budget.monthsTotal)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {budget.monthsTotal === null
              ? `${formatEuro(budget.amountCents)} pro Monat ohne Enddatum.`
              : `${budget.monthsTotal} Monate × ${formatEuro(budget.amountCents)}.`}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {/* Soll/Ist-Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Soll/Ist-Verlauf</CardTitle>
            <CardDescription>
              Budget (Soll) gegen erfasste Ist-Kosten je Monat — Monate ohne Ist-Wert zeigen 0 €.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-[220px] w-full">
            <BarChart data={chartData} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
              <CartesianGrid vertical={false} strokeOpacity={0.4} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} interval="preserveStartEnd" />
              <YAxis tickLine={false} axisLine={false} tickFormatter={euroAxis} width={64} />
              <ChartTooltip
                content={({ active, payload, label }) => {
                  if (!active || !payload?.length) return null;
                  const point = payload[0].payload as { budget: number; ist: number };
                  const deviation = point.ist - point.budget;
                  return (
                    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
                      <p className="mb-1 font-medium">{label}</p>
                      <p className="flex justify-between gap-4">
                        <span className="text-muted-foreground">Budget</span>
                        <span className="font-mono">{formatEuro(Math.round(point.budget * 100))}</span>
                      </p>
                      <p className="flex justify-between gap-4">
                        <span className="text-muted-foreground">Ist</span>
                        <span className="font-mono">{formatEuro(Math.round(point.ist * 100))}</span>
                      </p>
                      <p className="mt-1 flex justify-between gap-4 border-t pt-1 font-medium">
                        <span>Abweichung</span>
                        <span className="font-mono">
                          {deviation > 0 ? "+" : ""}
                          {formatEuro(Math.round(deviation * 100))}
                        </span>
                      </p>
                    </div>
                  );
                }}
              />
              <Bar dataKey="budget" fill="var(--brand-cyan)" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
              <Bar dataKey="ist" fill="var(--foreground)" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
              <ChartLegend content={<ChartLegendContent />} />
            </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        {/* Monatstabelle */}
        <Card>
          <CardHeader>
            <CardTitle>Monatsübersicht</CardTitle>
            <CardDescription>Soll, Ist und Abweichung je Monat des Zeitraums.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="max-h-[380px] overflow-auto rounded-md border">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="[&>th]:sticky [&>th]:top-0 [&>th]:z-10 [&>th]:whitespace-nowrap [&>th]:bg-muted [&>th]:px-3 [&>th]:py-2 [&>th]:text-left [&>th]:font-medium [&>th]:text-muted-foreground">
                    <th>Monat</th>
                    <th className="text-right">Budget</th>
                    <th className="text-right">Ist</th>
                    <th className="text-right">Abweichung</th>
                    <th className="text-right">%</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr
                      key={row.month}
                      className={cn(
                        "border-t [&>td]:whitespace-nowrap [&>td]:px-3 [&>td]:py-2",
                        row.isOverspent ? "bg-[var(--status-critical)]/10" : "bg-card",
                      )}
                    >
                      <td className={cn(row.month === currentMonth && "font-medium")}>
                        {formatMonth(row.month)}
                        {row.month === currentMonth && (
                          <Badge variant="outline" className="ml-2">
                            aktuell
                          </Badge>
                        )}
                      </td>
                      <td className="text-right font-mono tabular-nums">
                        {row.budgetCents === null ? "—" : formatEuro(row.budgetCents)}
                      </td>
                      <td className="text-right font-mono tabular-nums">
                        {row.actualCents === null ? "—" : formatEuro(row.actualCents)}
                      </td>
                      <td
                        className={cn(
                          "text-right font-mono tabular-nums",
                          row.isOverspent && "text-[var(--status-critical)]",
                        )}
                      >
                        {row.deviationCents === null
                          ? "—"
                          : `${row.deviationCents > 0 ? "+" : ""}${formatEuro(row.deviationCents)}`}
                      </td>
                      <td
                        className={cn(
                          "text-right font-mono tabular-nums",
                          row.isOverspent && "text-[var(--status-critical)]",
                        )}
                      >
                        {row.deviationPct === null ? "—" : formatPercent(row.deviationPct, { withSign: true })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Ist-Einträge */}
        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div className="space-y-1.5">
              <CardTitle>Ist-Kosten in diesem Budget</CardTitle>
              <CardDescription>
                Erfasste Kosten der Kategorie „{budget.category}“ im Budget-Zeitraum.
              </CardDescription>
            </div>
            <FormDialog
              title="Ist-Kosten erfassen"
              action={saveVariableCost}
              trigger={
                <Button size="sm">
                  <Plus className="h-4 w-4" /> Erfassen
                </Button>
              }
            >
              <IstFields category={budget.category} currentMonth={currentMonth} />
            </FormDialog>
          </CardHeader>
          <CardContent>
            {entries.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Noch keine Ist-Kosten im Zeitraum erfasst — über „Erfassen“ den ersten Betrag eintragen.
              </p>
            ) : (
              <div className="max-h-[380px] overflow-auto rounded-md border">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="[&>th]:sticky [&>th]:top-0 [&>th]:z-10 [&>th]:whitespace-nowrap [&>th]:bg-muted [&>th]:px-3 [&>th]:py-2 [&>th]:text-left [&>th]:font-medium [&>th]:text-muted-foreground">
                      <th>Monat</th>
                      <th className="text-right">Betrag</th>
                      <th>Notiz</th>
                      <th className="w-24 text-right">Aktionen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((entry) => (
                      <tr key={entry.id} className="border-t bg-card [&>td]:px-3 [&>td]:py-1.5">
                        <td className="font-medium">{formatMonth(entry.month)}</td>
                        <td className="text-right font-mono tabular-nums">{formatEuro(entry.amountCents)}</td>
                        <td className="max-w-40 truncate text-muted-foreground">{entry.note}</td>
                        <td className="text-right">
                          <span className="flex justify-end gap-1">
                            <FormDialog
                              title="Ist-Kosten bearbeiten"
                              action={saveVariableCost}
                              trigger={
                                <Button variant="ghost" size="icon" aria-label="Bearbeiten">
                                  <Pencil className="h-4 w-4" />
                                </Button>
                              }
                            >
                              <IstFields category={budget.category} currentMonth={currentMonth} initial={entry} />
                            </FormDialog>
                            <DeleteButton
                              action={deleteVariableCost.bind(null, entry.id)}
                              itemLabel={`${budget.category} ${formatMonth(entry.month)}`}
                            />
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
