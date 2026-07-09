"use client";

// Detail-Drawer für einen Monat: vollständige Aufschlüsselung aller Posten mit
// Quellen-Kennzeichnung (Ist / Budget / Fixkosten), plus die Rechnung
// Anfangsbestand + Einzahlungen − Auszahlungen = Endbestand.

import { Badge } from "@/components/ui/badge";
import { DetailField, DetailSheet } from "@/components/detail/detail-sheet";
import { formatEuro, formatMonth } from "@/lib/format";
import type { LineItemSource, MonthRow } from "@/lib/liquidity/projection";

const SOURCE_LABEL: Record<LineItemSource, string> = {
  RECURRING_REVENUE: "Umsatz",
  SCHEDULED_IN: "Zahlung",
  FIXED_COST: "Fixkosten",
  VARIABLE_COST: "Ist",
  BUDGET: "Budget",
  SCHEDULED_OUT: "Zahlung",
};

const INFLOW_SOURCES: ReadonlySet<LineItemSource> = new Set(["RECURRING_REVENUE", "SCHEDULED_IN"]);

export function MonthDetail({
  row,
  reserveCents,
  onOpenChange,
}: {
  row: MonthRow | null;
  reserveCents: number;
  onOpenChange: (open: boolean) => void;
}) {
  const inflows = row?.items.filter((i) => INFLOW_SOURCES.has(i.source)) ?? [];
  const outflows = row?.items.filter((i) => !INFLOW_SOURCES.has(i.source)) ?? [];
  const belowZero = row ? row.endCents < 0 : false;
  const belowReserve = row ? !belowZero && row.endCents < reserveCents : false;
  const deviationCents = row?.isAnchored ? row.anchorCents! - row.computedEndCents : 0;

  return (
    <DetailSheet
      open={row !== null}
      onOpenChange={onOpenChange}
      title={row ? formatMonth(row.month) : ""}
      description="Aufschlüsselung des Monats"
    >
      {row && (
        <>
          <DetailField label="Anfangsbestand">{formatEuro(row.startCents)}</DetailField>

          <p className="pt-3 pb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Einzahlungen · {formatEuro(row.inflowCents)}
          </p>
          {inflows.length === 0 ? (
            <p className="py-1.5 text-sm text-muted-foreground">Keine</p>
          ) : (
            inflows.map((item, i) => (
              <div key={i} className="flex items-center justify-between gap-2 border-b py-2 last:border-b-0">
                <span className="flex min-w-0 items-center gap-2 text-sm">
                  <Badge variant="outline" className="shrink-0">
                    {SOURCE_LABEL[item.source]}
                  </Badge>
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="font-mono text-sm tabular-nums text-[var(--status-good)]">
                  +{formatEuro(item.amountCents)}
                </span>
              </div>
            ))
          )}

          <p className="pt-3 pb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Auszahlungen · {formatEuro(row.outflowCents)}
          </p>
          {outflows.length === 0 ? (
            <p className="py-1.5 text-sm text-muted-foreground">Keine</p>
          ) : (
            outflows.map((item, i) => (
              <div key={i} className="flex items-center justify-between gap-2 border-b py-2 last:border-b-0">
                <span className="flex min-w-0 items-center gap-2 text-sm">
                  <Badge variant="outline" className="shrink-0">
                    {SOURCE_LABEL[item.source]}
                  </Badge>
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="font-mono text-sm tabular-nums text-[var(--status-critical)]">
                  −{formatEuro(item.amountCents)}
                </span>
              </div>
            ))
          )}

          <div className="mt-3 border-t pt-2">
            <DetailField label="Netto-Cashflow">
              <span className={row.netCents < 0 ? "text-[var(--status-critical)]" : "text-[var(--status-good)]"}>
                {formatEuro(row.netCents)}
              </span>
            </DetailField>
            <DetailField label="Endbestand">
              {formatEuro(row.endCents)}
              {row.isAnchored && (
                <Badge variant="outline" className="ml-2">
                  Ist
                </Badge>
              )}
            </DetailField>
            {row.isAnchored && deviationCents !== 0 && (
              <DetailField label="Plan/Ist-Abweichung">
                {deviationCents > 0 ? "+" : ""}
                {formatEuro(deviationCents)}
              </DetailField>
            )}
            {(belowReserve || belowZero) && (
              <div className="pt-2">
                <Badge variant={belowZero ? "destructive" : "outline"}>
                  {belowZero ? "Bestand negativ" : "unter Mindestreserve"}
                </Badge>
              </div>
            )}
          </div>
        </>
      )}
    </DetailSheet>
  );
}
