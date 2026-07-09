"use client";

// Kostenstruktur: Auszahlungen der nächsten 12 Monate nach Kategorie (Donut)
// plus Aufteilung fix vs. variabel als Übersicht daneben.

import { Cell, Pie, PieChart } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import type { ChartConfig } from "@/components/ui/chart";
import { formatEuroRounded } from "@/lib/format";

export interface CostCategorySlice {
  category: string;
  euros: number;
}

interface Props {
  slices: CostCategorySlice[]; // absteigend sortiert, max. 8 (Rest in "Sonstige")
  fixedEuros: number;
  variableEuros: number;
  scheduledEuros: number;
}

// Feste Slot-Reihenfolge der validierten Palette — nie rotieren.
const SLOT_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
  "var(--chart-7)",
  "var(--chart-8)",
];

const chartConfig = { euros: { label: "Auszahlungen" } } satisfies ChartConfig;

export function CostStructureChart({ slices, fixedEuros, variableEuros, scheduledEuros }: Props) {
  const total = slices.reduce((sum, s) => sum + s.euros, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Kostenstruktur</CardTitle>
        <CardDescription>Geplante Auszahlungen der nächsten 12 Monate nach Kategorie</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <ChartContainer config={chartConfig} className="mx-auto aspect-square h-[200px] shrink-0">
          <PieChart>
            <ChartTooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const slice = payload[0].payload as CostCategorySlice;
                return (
                  <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
                    <p className="font-medium">{slice.category}</p>
                    <p className="font-mono">{formatEuroRounded(Math.round(slice.euros * 100))}</p>
                    <p className="text-muted-foreground">
                      {total > 0 ? `${Math.round((slice.euros / total) * 100)} % der Auszahlungen` : ""}
                    </p>
                  </div>
                );
              }}
            />
            <Pie
              data={slices}
              dataKey="euros"
              nameKey="category"
              innerRadius={55}
              outerRadius={90}
              paddingAngle={2}
              stroke="var(--background)"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {slices.map((slice, index) => (
                <Cell key={slice.category} fill={SLOT_COLORS[index % SLOT_COLORS.length]} />
              ))}
            </Pie>
          </PieChart>
        </ChartContainer>
        <div className="min-w-0 flex-1 space-y-3">
          <ul className="space-y-1.5 text-sm">
            {slices.map((slice, index) => (
              <li key={slice.category} className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: SLOT_COLORS[index % SLOT_COLORS.length] }}
                  />
                  <span className="truncate">{slice.category}</span>
                </span>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {formatEuroRounded(Math.round(slice.euros * 100))}
                </span>
              </li>
            ))}
          </ul>
          <div className="border-t pt-3 text-xs text-muted-foreground">
            <p className="flex justify-between">
              <span>Fixkosten</span>
              <span className="font-mono tabular-nums">{formatEuroRounded(Math.round(fixedEuros * 100))}</span>
            </p>
            <p className="flex justify-between">
              <span>Variable Kosten &amp; Budgets</span>
              <span className="font-mono tabular-nums">{formatEuroRounded(Math.round(variableEuros * 100))}</span>
            </p>
            <p className="flex justify-between">
              <span>Terminierte Zahlungen</span>
              <span className="font-mono tabular-nums">{formatEuroRounded(Math.round(scheduledEuros * 100))}</span>
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
