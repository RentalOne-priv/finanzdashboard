"use client";

// Ein- und Auszahlungen pro Monat: Einzahlungen als positive, Auszahlungen als
// negative Balken (gemeinsamer Stack um die Nulllinie), Netto-Cashflow als Linie.

import { Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip } from "@/components/ui/chart";
import type { ChartConfig } from "@/components/ui/chart";
import { formatEuro } from "@/lib/format";

export interface CashflowPoint {
  month: string;
  label: string;
  einzahlungen: number; // Euro, positiv
  auszahlungen: number; // Euro, negativ (für die Darstellung unter der Nulllinie)
  netto: number; // Euro
}

const chartConfig = {
  einzahlungen: { label: "Einzahlungen", color: "var(--status-good)" },
  auszahlungen: { label: "Auszahlungen", color: "var(--status-critical)" },
  netto: { label: "Netto-Cashflow", color: "var(--foreground)" },
} satisfies ChartConfig;

function euroAxis(value: number): string {
  return `${Math.round(value / 1000).toLocaleString("de-DE")} T€`;
}

export function CashflowChart({
  data,
  onSelectMonth,
}: {
  data: CashflowPoint[];
  onSelectMonth?: (month: string) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Ein- und Auszahlungen pro Monat</CardTitle>
        <CardDescription>Einzahlungen oben, Auszahlungen unten — die Linie zeigt den Netto-Cashflow</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <ComposedChart
            data={data}
            stackOffset="sign"
            margin={{ top: 8, right: 16, bottom: 0, left: 8 }}
            onClick={(state) => {
              if (!onSelectMonth) return;
              const s = state as { activeLabel?: string; activeTooltipIndex?: number | null };
              const point =
                data.find((d) => d.label === s.activeLabel) ??
                (typeof s.activeTooltipIndex === "number" ? data[s.activeTooltipIndex] : undefined);
              if (point) onSelectMonth(point.month);
            }}
            className={onSelectMonth ? "cursor-pointer" : undefined}
          >
            <CartesianGrid vertical={false} strokeOpacity={0.4} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} interval="preserveStartEnd" />
            <YAxis tickLine={false} axisLine={false} tickFormatter={euroAxis} width={64} />
            <ChartTooltip
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const point = payload[0].payload as CashflowPoint;
                return (
                  <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
                    <p className="mb-1 font-medium">{label}</p>
                    <p className="flex justify-between gap-4">
                      <span className="text-muted-foreground">Einzahlungen</span>
                      <span className="font-mono">{formatEuro(Math.round(point.einzahlungen * 100))}</span>
                    </p>
                    <p className="flex justify-between gap-4">
                      <span className="text-muted-foreground">Auszahlungen</span>
                      <span className="font-mono">{formatEuro(Math.round(Math.abs(point.auszahlungen) * 100))}</span>
                    </p>
                    <p className="mt-1 flex justify-between gap-4 border-t pt-1 font-medium">
                      <span>Netto</span>
                      <span className="font-mono">{formatEuro(Math.round(point.netto * 100))}</span>
                    </p>
                  </div>
                );
              }}
            />
            <ReferenceLine y={0} stroke="var(--foreground)" strokeOpacity={0.5} />
            <Bar
              dataKey="einzahlungen"
              stackId="flow"
              fill="var(--status-good)"
              radius={[4, 4, 0, 0]}
              maxBarSize={22}
              isAnimationActive={false}
            />
            <Bar
              dataKey="auszahlungen"
              stackId="flow"
              fill="var(--status-critical)"
              radius={[0, 0, 4, 4]}
              maxBarSize={22}
              isAnimationActive={false}
            />
            <Line
              dataKey="netto"
              type="monotone"
              stroke="var(--foreground)"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
            <ChartLegend content={<ChartLegendContent />} />
          </ComposedChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
