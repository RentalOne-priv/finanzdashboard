"use client";

// Zentraler Chart: Liquiditätsverlauf.
// Ist-Kontostände als durchgezogene Linie, Projektion gestrichelt (gleiche Farbe —
// gleiche Größe, nur unterschiedliche Gewissheit). Mindestreserve als amber
// gestrichelte Schwelle, Nulllinie, Unterschreitungsmonat rot markiert.

import { CartesianGrid, Line, LineChart, ReferenceDot, ReferenceLine, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import type { ChartConfig } from "@/components/ui/chart";
import { formatEuro } from "@/lib/format";

export interface LiquidityPoint {
  month: string; // "JJJJ-MM"
  label: string; // "Juli 26"
  ist: number | null; // Euro (nicht Cent), nur verankerte Monate
  plan: number | null; // Euro, ab letztem Ist-Wert
  isAnchored: boolean;
}

interface Props {
  data: LiquidityPoint[];
  reserveEuros: number;
  breachMonth: string | null; // erster Monat unter der Reserve
  negativeMonth: string | null; // erster Monat unter 0
  currentMonth: string;
  onSelectMonth?: (month: string) => void;
}

const chartConfig = {
  ist: { label: "Kontostand (Ist)", color: "var(--chart-1)" },
  plan: { label: "Projektion", color: "var(--chart-1)" },
} satisfies ChartConfig;

function euroAxis(value: number): string {
  return `${Math.round(value / 1000).toLocaleString("de-DE")} T€`;
}

export function LiquidityChart({
  data,
  reserveEuros,
  breachMonth,
  negativeMonth,
  currentMonth,
  onSelectMonth,
}: Props) {
  const breachPoint = breachMonth ? data.find((d) => d.month === breachMonth) : undefined;
  const currentLabel = data.find((d) => d.month === currentMonth)?.label;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Liquiditätsverlauf</CardTitle>
        <CardDescription>
          Ist-Kontostand (durchgezogen) und Projektion (gestrichelt) — mit Mindestreserve als Schwelle
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[340px] w-full">
          <LineChart
            data={data}
            margin={{ top: 24, right: 16, bottom: 0, left: 8 }}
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
                const point = payload[0].payload as LiquidityPoint;
                const value = point.ist ?? point.plan;
                if (value === null || value === undefined) return null;
                return (
                  <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
                    <p className="font-medium">{label}</p>
                    <p className="text-muted-foreground">
                      {point.isAnchored ? "Kontostand (Ist)" : "Projektion"}:{" "}
                      <span className="font-mono font-medium text-foreground">{formatEuro(Math.round(value * 100))}</span>
                    </p>
                  </div>
                );
              }}
            />
            {/* Nulllinie */}
            <ReferenceLine y={0} stroke="var(--foreground)" strokeOpacity={0.5} />
            {/* Mindestreserve als Schwelle */}
            <ReferenceLine
              y={reserveEuros}
              stroke="var(--brand-orange)"
              strokeDasharray="6 4"
              strokeWidth={2}
              ifOverflow="extendDomain"
              label={{
                value: `Mindestreserve ${euroAxis(reserveEuros)}`,
                position: "insideBottomLeft",
                fill: "var(--muted-foreground)",
                fontSize: 11,
              }}
            />
            {/* Markierung "heute" (Grenze Ist/Projektion) */}
            {currentLabel && (
              <ReferenceLine
                x={currentLabel}
                stroke="var(--muted-foreground)"
                strokeDasharray="2 4"
                label={{ value: "heute", position: "top", fill: "var(--muted-foreground)", fontSize: 11 }}
              />
            )}
            {/* Erster Monat unter der Reserve */}
            {breachPoint && (
              <ReferenceLine
                x={breachPoint.label}
                stroke="var(--status-critical)"
                strokeDasharray="4 4"
                strokeWidth={2}
                label={{
                  value: negativeMonth === breachMonth ? "Bestand negativ" : "Reserve unterschritten",
                  position: "left",
                  fill: "var(--status-critical)",
                  fontSize: 11,
                }}
              />
            )}
            {breachPoint && breachPoint.plan !== null && (
              <ReferenceDot
                x={breachPoint.label}
                y={breachPoint.plan}
                r={5}
                fill="var(--status-critical)"
                stroke="var(--background)"
                strokeWidth={2}
              />
            )}
            <Line
              dataKey="ist"
              type="monotone"
              stroke="var(--chart-1)"
              strokeWidth={2}
              dot={{ r: 3, fill: "var(--chart-1)", strokeWidth: 0 }}
              connectNulls
              isAnimationActive={false}
            />
            <Line
              dataKey="plan"
              type="monotone"
              stroke="var(--chart-1)"
              strokeWidth={2}
              strokeDasharray="6 4"
              dot={false}
              connectNulls
              isAnimationActive={false}
            />
          </LineChart>
        </ChartContainer>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-5 rounded bg-[var(--chart-1)]" /> Ist-Kontostand
          </span>
          <span className="flex items-center gap-1.5">
            <svg width="20" height="2" className="shrink-0">
              <line x1="0" y1="1" x2="20" y2="1" stroke="var(--chart-1)" strokeWidth="2" strokeDasharray="4 3" />
            </svg>
            Projektion
          </span>
          <span className="flex items-center gap-1.5">
            <svg width="20" height="2" className="shrink-0">
              <line x1="0" y1="1" x2="20" y2="1" stroke="var(--brand-orange)" strokeWidth="2" strokeDasharray="4 3" />
            </svg>
            Mindestreserve
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
