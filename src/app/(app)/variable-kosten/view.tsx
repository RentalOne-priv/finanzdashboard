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
import { MonthPicker } from "@/components/forms/month-picker";
import { centsToInputValue, formatEuro, formatMonth } from "@/lib/format";
import { deleteVariableCost, saveVariableCost } from "@/server/actions";

export interface VariableCostItem {
  id: string;
  month: string;
  category: string;
  amountCents: number;
  isActual: boolean;
  note: string | null;
}

const CATEGORY_SUGGESTIONS = ["Marketing", "Reisekosten", "Events", "Bürobedarf", "Sonstiges"];

function VariableCostFields({ initial }: { initial?: VariableCostItem }) {
  const values = useFormValues();
  return (
    <>
      {initial && <input type="hidden" name="id" value={initial.id} />}
      {/* Variable Kosten sind hier immer Ist-Werte; die Planung läuft über Budgets. */}
      <input type="hidden" name="isActual" value="on" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="month">Monat</Label>
          <MonthPicker id="month" name="month" defaultValue={values.month ?? initial?.month} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="amount">Betrag (€)</Label>
          <Input
            id="amount"
            name="amount"
            inputMode="decimal"
            placeholder="z. B. 3.000,00"
            defaultValue={values.amount ?? (initial ? centsToInputValue(initial.amountCents) : "")}
            required
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="category">Kategorie</Label>
        <Input
          id="category"
          name="category"
          list="variable-kategorien"
          defaultValue={values.category ?? initial?.category}
          placeholder="z. B. Marketing"
          required
        />
        <datalist id="variable-kategorien">
          {CATEGORY_SUGGESTIONS.map((category) => (
            <option key={category} value={category} />
          ))}
        </datalist>
      </div>
      <p className="text-xs text-muted-foreground">
        Hier werden tatsächlich angefallene Kosten (Ist) erfasst. Geplante Beträge legst du unter
        „Budgets“ an — ein erfasster Ist-Wert hat in der Projektion Vorrang vor dem Budget.
      </p>
      <div className="space-y-2">
        <Label htmlFor="note">Notiz (optional)</Label>
        <Input id="note" name="note" defaultValue={values.note ?? initial?.note ?? ""} />
      </div>
    </>
  );
}

export function VariableKostenView({ items }: { items: VariableCostItem[] }) {
  const [detail, setDetail] = useState<VariableCostItem | null>(null);
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="space-y-1.5">
          <CardTitle>Variable Kosten (Ist)</CardTitle>
          <CardDescription>
            Tatsächlich angefallene, monatlich schwankende Kosten pro Monat und Kategorie. Die Planung
            läuft über „Budgets“; ein erfasster Ist-Wert hat in der Projektion Vorrang.
          </CardDescription>
        </div>
        <FormDialog
          title="Variable Kosten erfassen"
          action={saveVariableCost}
          trigger={
            <Button>
              <Plus className="h-4 w-4" /> Neuer Eintrag
            </Button>
          }
        >
          <VariableCostFields />
        </FormDialog>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Noch keine variablen Kosten erfasst.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Monat</TableHead>
                <TableHead>Kategorie</TableHead>
                <TableHead className="text-right">Betrag</TableHead>
                <TableHead>Notiz</TableHead>
                <TableHead className="w-24 text-right">Aktionen</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <ClickableRow key={item.id} onOpen={() => setDetail(item)}>
                  <TableCell className="font-medium">{formatMonth(item.month)}</TableCell>
                  <TableCell>{item.category}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{formatEuro(item.amountCents)}</TableCell>
                  <TableCell className="max-w-48 truncate text-muted-foreground">{item.note}</TableCell>
                  <RowActions>
                    <FormDialog
                      title="Variable Kosten bearbeiten"
                      action={saveVariableCost}
                      trigger={
                        <Button variant="ghost" size="icon" aria-label="Bearbeiten">
                          <Pencil className="h-4 w-4" />
                        </Button>
                      }
                    >
                      <VariableCostFields initial={item} />
                    </FormDialog>
                    <DeleteButton
                      action={deleteVariableCost.bind(null, item.id)}
                      itemLabel={`${item.category} ${formatMonth(item.month)}`}
                    />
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
        title={detail ? `${detail.category} · ${formatMonth(detail.month)}` : ""}
        description="Variable Kosten (Ist)"
      >
        {detail && (
          <>
            <DetailField label="Monat">{formatMonth(detail.month)}</DetailField>
            <DetailField label="Kategorie">{detail.category}</DetailField>
            <DetailField label="Betrag">{formatEuro(detail.amountCents)}</DetailField>
            <DetailField label="Notiz">{detail.note || "—"}</DetailField>
          </>
        )}
      </DetailSheet>
    </Card>
  );
}
