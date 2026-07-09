"use client";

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
import { useState } from "react";
import { ClickableRow, RowActions } from "@/components/detail/clickable-row";
import { DetailField, DetailSheet } from "@/components/detail/detail-sheet";
import { DeleteButton } from "@/components/forms/delete-button";
import { FormDialog, useFormValues } from "@/components/forms/form-dialog";
import { NativeSelect } from "@/components/forms/native-select";
import { centsToInputValue, formatDate, formatEuro } from "@/lib/format";
import { FIXED_COST_INTERVALS, INTERVAL_LABELS } from "@/lib/liquidity/types";
import type { FixedCostInterval } from "@/lib/liquidity/types";
import { deleteFixedCost, saveFixedCost } from "@/server/actions";

export interface FixedCostItem {
  id: string;
  name: string;
  amountCents: number;
  interval: FixedCostInterval;
  startDate: string; // ISO
  endDate: string | null;
  category: string;
  note: string | null;
}

const CATEGORY_SUGGESTIONS = ["Personal", "Miete", "Software", "Versicherung", "Beratung", "Sonstiges"];

function FixedCostFields({ initial }: { initial?: FixedCostItem }) {
  const values = useFormValues();
  return (
    <>
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <div className="space-y-2">
        <Label htmlFor="name">Bezeichnung</Label>
        <Input id="name" name="name" defaultValue={values.name ?? initial?.name} placeholder="z. B. Büromiete" required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="amount">Betrag (€)</Label>
          <Input
            id="amount"
            name="amount"
            inputMode="decimal"
            placeholder="z. B. 1.950,00"
            defaultValue={values.amount ?? (initial ? centsToInputValue(initial.amountCents) : "")}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="interval">Intervall</Label>
          <NativeSelect id="interval" name="interval" defaultValue={values.interval ?? initial?.interval ?? "MONTHLY"}>
            {FIXED_COST_INTERVALS.map((interval) => (
              <option key={interval} value={interval}>
                {INTERVAL_LABELS[interval]}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="startDate">Startdatum (erste Fälligkeit)</Label>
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
        <Label htmlFor="category">Kategorie</Label>
        <Input
          id="category"
          name="category"
          list="fixkosten-kategorien"
          defaultValue={values.category ?? initial?.category}
          placeholder="z. B. Personal"
          required
        />
        <datalist id="fixkosten-kategorien">
          {CATEGORY_SUGGESTIONS.map((category) => (
            <option key={category} value={category} />
          ))}
        </datalist>
      </div>
      <div className="space-y-2">
        <Label htmlFor="note">Notiz (optional)</Label>
        <Input id="note" name="note" defaultValue={values.note ?? initial?.note ?? ""} />
      </div>
    </>
  );
}

export function FixkostenView({ items }: { items: FixedCostItem[] }) {
  const [detail, setDetail] = useState<FixedCostItem | null>(null);
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="space-y-1.5">
          <CardTitle>Fixkosten</CardTitle>
          <CardDescription>
            Wiederkehrende Kosten. Nicht-monatliche Posten werden automatisch in den richtigen Monaten
            fällig gestellt — z. B. vierteljährlich ab Januar in Januar, April, Juli und Oktober.
          </CardDescription>
        </div>
        <FormDialog
          title="Fixkosten anlegen"
          action={saveFixedCost}
          trigger={
            <Button>
              <Plus className="h-4 w-4" /> Neue Position
            </Button>
          }
        >
          <FixedCostFields />
        </FormDialog>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Noch keine Fixkosten erfasst.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Bezeichnung</TableHead>
                <TableHead>Kategorie</TableHead>
                <TableHead className="text-right">Betrag</TableHead>
                <TableHead>Intervall</TableHead>
                <TableHead>Von</TableHead>
                <TableHead>Bis</TableHead>
                <TableHead className="w-24 text-right">Aktionen</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <ClickableRow key={item.id} onOpen={() => setDetail(item)}>
                  <TableCell className="max-w-64 truncate font-medium">{item.name}</TableCell>
                  <TableCell>{item.category}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{formatEuro(item.amountCents)}</TableCell>
                  <TableCell>{INTERVAL_LABELS[item.interval]}</TableCell>
                  <TableCell>{formatDate(new Date(item.startDate))}</TableCell>
                  <TableCell>{item.endDate ? formatDate(new Date(item.endDate)) : "—"}</TableCell>
                  <RowActions>
                    <FormDialog
                      title="Fixkosten bearbeiten"
                      action={saveFixedCost}
                      trigger={
                        <Button variant="ghost" size="icon" aria-label="Bearbeiten">
                          <Pencil className="h-4 w-4" />
                        </Button>
                      }
                    >
                      <FixedCostFields initial={item} />
                    </FormDialog>
                    <DeleteButton action={deleteFixedCost.bind(null, item.id)} itemLabel={item.name} />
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
        description="Fixkosten-Position"
      >
        {detail && (
          <>
            <DetailField label="Betrag">{formatEuro(detail.amountCents)}</DetailField>
            <DetailField label="Intervall">{INTERVAL_LABELS[detail.interval]}</DetailField>
            <DetailField label="Kategorie">{detail.category}</DetailField>
            <DetailField label="Erste Fälligkeit">{formatDate(new Date(detail.startDate))}</DetailField>
            <DetailField label="Enddatum">
              {detail.endDate ? formatDate(new Date(detail.endDate)) : "—"}
            </DetailField>
            <DetailField label="Notiz">{detail.note || "—"}</DetailField>
          </>
        )}
      </DetailSheet>
    </Card>
  );
}
