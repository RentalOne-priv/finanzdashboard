"use client";

import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ClickableRow, RowActions } from "@/components/detail/clickable-row";
import { DetailField, DetailSheet } from "@/components/detail/detail-sheet";
import { DeleteButton } from "@/components/forms/delete-button";
import { FormDialog, useFormValues } from "@/components/forms/form-dialog";
import { centsToInputValue, formatDate, formatEuro, formatPercent } from "@/lib/format";
import { deleteRecurringRevenue, saveRecurringRevenue } from "@/server/actions";

export interface RevenueItem {
  id: string;
  name: string;
  monthlyAmountCents: number;
  growthRatePercent: number | null;
  startDate: string; // ISO
  endDate: string | null;
  note: string | null;
}

function RevenueFields({ initial }: { initial?: RevenueItem }) {
  const values = useFormValues();
  return (
    <>
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <div className="space-y-2">
        <Label htmlFor="name">Bezeichnung</Label>
        <Input id="name" name="name" defaultValue={values.name ?? initial?.name} placeholder="z. B. Abo-Umsatz (MRR)" required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="amount">Betrag pro Monat (€)</Label>
          <Input
            id="amount"
            name="amount"
            inputMode="decimal"
            placeholder="z. B. 9.800,00"
            defaultValue={values.amount ?? (initial ? centsToInputValue(initial.monthlyAmountCents) : "")}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="growthRate">Wachstum (% pro Monat, optional)</Label>
          <Input
            id="growthRate"
            name="growthRate"
            inputMode="decimal"
            placeholder="z. B. 5"
            defaultValue={values.growthRate ?? initial?.growthRatePercent?.toString().replace(".", ",") ?? ""}
          />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Das Wachstum wirkt wie Zinseszins ab dem Startmonat: 9.800 € mit 5 % sind im Folgemonat 10.290 €,
        danach 10.804,50 € usw.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="startDate">Startdatum</Label>
          <Input
            id="startDate"
            name="startDate"
            type="date"
            defaultValue={values.startDate ?? initial?.startDate.slice(0, 10)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="endDate">Enddatum (optional)</Label>
          <Input id="endDate" name="endDate" type="date" defaultValue={values.endDate ?? initial?.endDate?.slice(0, 10) ?? ""} />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="note">Notiz (optional)</Label>
        <Input id="note" name="note" defaultValue={values.note ?? initial?.note ?? ""} />
      </div>
    </>
  );
}

export function EinnahmenView({ items }: { items: RevenueItem[] }) {
  const [detail, setDetail] = useState<RevenueItem | null>(null);
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="space-y-1.5">
          <CardTitle>Einnahmen (wiederkehrend)</CardTitle>
          <CardDescription>
            Monatlich wiederkehrende Einnahmen wie Abo-Umsatz, optional mit monatlicher Wachstumsrate.
            Einmalige Eingänge (Investoren-Tranche, Fördermittel) gehören zu den terminierten Zahlungen.
          </CardDescription>
        </div>
        <FormDialog
          title="Einnahme anlegen"
          action={saveRecurringRevenue}
          trigger={
            <Button>
              <Plus className="h-4 w-4" /> Neue Einnahme
            </Button>
          }
        >
          <RevenueFields />
        </FormDialog>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Noch keine Einnahmen erfasst.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Bezeichnung</TableHead>
                <TableHead className="text-right">Betrag/Monat</TableHead>
                <TableHead className="text-right">Wachstum</TableHead>
                <TableHead>Von</TableHead>
                <TableHead>Bis</TableHead>
                <TableHead className="w-24 text-right">Aktionen</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <ClickableRow key={item.id} onOpen={() => setDetail(item)}>
                  <TableCell className="max-w-64 truncate font-medium">{item.name}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {formatEuro(item.monthlyAmountCents)}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {item.growthRatePercent
                      ? `${item.growthRatePercent.toLocaleString("de-DE")} %/Monat`
                      : "—"}
                  </TableCell>
                  <TableCell>{formatDate(new Date(item.startDate))}</TableCell>
                  <TableCell>{item.endDate ? formatDate(new Date(item.endDate)) : "—"}</TableCell>
                  <RowActions>
                    <FormDialog
                      title="Einnahme bearbeiten"
                      action={saveRecurringRevenue}
                      trigger={
                        <Button variant="ghost" size="icon" aria-label="Bearbeiten">
                          <Pencil className="h-4 w-4" />
                        </Button>
                      }
                    >
                      <RevenueFields initial={item} />
                    </FormDialog>
                    <DeleteButton action={deleteRecurringRevenue.bind(null, item.id)} itemLabel={item.name} />
                  </RowActions>
                </ClickableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <DetailSheet
        open={detail !== null}
        onOpenChange={(open) => !open && setDetail(null)}
        title={detail?.name ?? ""}
        description="Wiederkehrende Einnahme"
      >
        {detail && (
          <>
            <DetailField label="Betrag pro Monat">{formatEuro(detail.monthlyAmountCents)}</DetailField>
            <DetailField label="Wachstum">
              {detail.growthRatePercent ? `${formatPercent(detail.growthRatePercent)}/Monat` : "—"}
            </DetailField>
            <DetailField label="Start">{formatDate(new Date(detail.startDate))}</DetailField>
            <DetailField label="Ende">
              {detail.endDate ? formatDate(new Date(detail.endDate)) : "—"}
            </DetailField>
            <DetailField label="Notiz">{detail.note || "—"}</DetailField>
          </>
        )}
      </DetailSheet>
    </Card>
  );
}
