"use client";

// Monatsübersicht als kompakte, scrollbare Tabelle (fixierte Kopfzeile + erste
// Spalte). Ein Klick auf eine Zeile öffnet den Monatsdetail (Callback nach oben).

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { MonthRow } from "@/lib/liquidity/projection";
import { formatEuro, formatMonth } from "@/lib/format";
import { cn } from "@/lib/utils";

interface Props {
  rows: MonthRow[];
  reserveCents: number;
  onSelectMonth: (month: string) => void;
}

export function MonthTable({ rows, reserveCents, onSelectMonth }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Monatsübersicht</CardTitle>
        <CardDescription>
          Die Rechnung hinter der Kurve: Anfangsbestand + Einzahlungen − Auszahlungen = Endbestand.
          Zeile anklicken für die vollständige Aufschlüsselung.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="max-h-[460px] overflow-auto rounded-md border">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="[&>th]:sticky [&>th]:top-0 [&>th]:z-10 [&>th]:bg-muted [&>th]:px-3 [&>th]:py-2 [&>th]:text-muted-foreground [&>th]:font-medium">
                <th className="!left-0 !z-20 text-left">Monat</th>
                <th className="text-right">Anfang</th>
                <th className="text-right">Einzahlungen</th>
                <th className="text-right">Auszahlungen</th>
                <th className="text-right">Netto</th>
                <th className="text-right">Endbestand</th>
                <th className="text-right"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const belowZero = row.endCents < 0;
                const belowReserve = !belowZero && row.endCents < reserveCents;
                const deviationCents = row.isAnchored ? row.anchorCents! - row.computedEndCents : 0;
                const tint = belowZero
                  ? "bg-[var(--status-critical)]/10"
                  : belowReserve
                    ? "bg-[var(--status-warning)]/10"
                    : "bg-card";
                return (
                  <tr
                    key={row.month}
                    onClick={() => onSelectMonth(row.month)}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectMonth(row.month);
                      }
                    }}
                    className={cn(
                      "cursor-pointer border-t transition-colors hover:brightness-95 [&>td]:px-3 [&>td]:py-2",
                      tint,
                    )}
                  >
                    <td className={cn("sticky left-0 z-[1] font-medium", tint)}>{formatMonth(row.month)}</td>
                    <td className="text-right font-mono tabular-nums">{formatEuro(row.startCents)}</td>
                    <td className="text-right font-mono tabular-nums">{formatEuro(row.inflowCents)}</td>
                    <td className="text-right font-mono tabular-nums">−{formatEuro(row.outflowCents)}</td>
                    <td
                      className={cn(
                        "text-right font-mono tabular-nums",
                        row.netCents < 0 ? "text-[var(--status-critical)]" : "text-[var(--status-good)]",
                      )}
                    >
                      {formatEuro(row.netCents)}
                    </td>
                    <td className="text-right font-mono font-medium tabular-nums">
                      {formatEuro(row.endCents)}
                      {row.isAnchored && deviationCents !== 0 && (
                        <span className="ml-1 text-xs font-normal text-muted-foreground">
                          ({deviationCents > 0 ? "+" : ""}
                          {formatEuro(deviationCents)})
                        </span>
                      )}
                    </td>
                    <td className="text-right">
                      <span className="flex justify-end gap-1">
                        {row.isAnchored && <Badge variant="outline">Ist</Badge>}
                        {belowReserve && <Badge variant="outline">unter Reserve</Badge>}
                        {belowZero && <Badge variant="destructive">negativ</Badge>}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
