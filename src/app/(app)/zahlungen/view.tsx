"use client";

import { ArrowDownLeft, ArrowUpRight, Pencil, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import type { PaymentDirection } from "@/lib/liquidity/types";
import { deleteScheduledPayment, saveScheduledPayment } from "@/server/actions";

export interface PaymentItem {
  id: string;
  name: string;
  amountCents: number;
  direction: PaymentDirection;
  dueDate: string; // ISO
  category: string;
  note: string | null;
}

const CATEGORY_SUGGESTIONS = [
  "Steuern",
  "Finanzierung",
  "Fördermittel",
  "Hardware",
  "Beratung",
  "Marketing",
  "Sonstiges",
];

function PaymentFields({ initial }: { initial?: PaymentItem }) {
  const values = useFormValues();
  return (
    <>
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <div className="space-y-2">
        <Label htmlFor="name">Bezeichnung</Label>
        <Input
          id="name"
          name="name"
          defaultValue={values.name ?? initial?.name}
          placeholder="z. B. Steuervorauszahlung Q3"
          required
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="amount">Betrag (€)</Label>
          <Input
            id="amount"
            name="amount"
            inputMode="decimal"
            placeholder="z. B. 18.500,00"
            defaultValue={values.amount ?? (initial ? centsToInputValue(initial.amountCents) : "")}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="direction">Richtung</Label>
          <NativeSelect id="direction" name="direction" defaultValue={values.direction ?? initial?.direction ?? "OUTGOING"}>
            <option value="OUTGOING">Auszahlung (Geld geht raus)</option>
            <option value="INCOMING">Einzahlung (Geld kommt rein)</option>
          </NativeSelect>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="dueDate">Fälligkeitsdatum</Label>
          <Input id="dueDate" name="dueDate" type="date" defaultValue={values.dueDate ?? initial?.dueDate.slice(0, 10)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="category">Kategorie</Label>
          <Input
            id="category"
            name="category"
            list="zahlungen-kategorien"
            defaultValue={values.category ?? initial?.category}
            placeholder="z. B. Steuern"
            required
          />
          <datalist id="zahlungen-kategorien">
            {CATEGORY_SUGGESTIONS.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="note">Notiz (optional)</Label>
        <Input id="note" name="note" defaultValue={values.note ?? initial?.note ?? ""} />
      </div>
    </>
  );
}

export function ZahlungenView({ items }: { items: PaymentItem[] }) {
  const [detail, setDetail] = useState<PaymentItem | null>(null);
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="space-y-1.5">
          <CardTitle>Terminierte Zahlungen</CardTitle>
          <CardDescription>
            Einmalzahlungen mit konkretem Fälligkeitsdatum — die vorausschauende Eingabe: künftige
            Belastungen (Steuervorauszahlung, Hardware) und Eingänge (Investoren-Tranche, Fördermittel)
            heute schon einplanen.
          </CardDescription>
        </div>
        <FormDialog
          title="Zahlung anlegen"
          action={saveScheduledPayment}
          trigger={
            <Button>
              <Plus className="h-4 w-4" /> Neue Zahlung
            </Button>
          }
        >
          <PaymentFields />
        </FormDialog>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Noch keine terminierten Zahlungen erfasst.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fällig am</TableHead>
                <TableHead>Bezeichnung</TableHead>
                <TableHead>Kategorie</TableHead>
                <TableHead>Richtung</TableHead>
                <TableHead className="text-right">Betrag</TableHead>
                <TableHead className="w-24 text-right">Aktionen</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <ClickableRow key={item.id} onOpen={() => setDetail(item)}>
                  <TableCell className="font-medium">{formatDate(new Date(item.dueDate))}</TableCell>
                  <TableCell className="max-w-64 truncate">{item.name}</TableCell>
                  <TableCell>{item.category}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="gap-1">
                      {item.direction === "INCOMING" ? (
                        <>
                          <ArrowDownLeft className="h-3 w-3 text-[var(--status-good)]" /> Einzahlung
                        </>
                      ) : (
                        <>
                          <ArrowUpRight className="h-3 w-3 text-[var(--status-critical)]" /> Auszahlung
                        </>
                      )}
                    </Badge>
                  </TableCell>
                  <TableCell
                    className={`text-right font-mono tabular-nums ${
                      item.direction === "INCOMING" ? "text-[var(--status-good)]" : ""
                    }`}
                  >
                    {item.direction === "INCOMING" ? "+" : "−"}
                    {formatEuro(item.amountCents)}
                  </TableCell>
                  <RowActions>
                    <FormDialog
                      title="Zahlung bearbeiten"
                      action={saveScheduledPayment}
                      trigger={
                        <Button variant="ghost" size="icon" aria-label="Bearbeiten">
                          <Pencil className="h-4 w-4" />
                        </Button>
                      }
                    >
                      <PaymentFields initial={item} />
                    </FormDialog>
                    <DeleteButton action={deleteScheduledPayment.bind(null, item.id)} itemLabel={item.name} />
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
        description="Terminierte Zahlung"
      >
        {detail && (
          <>
            <DetailField label="Fällig am">{formatDate(new Date(detail.dueDate))}</DetailField>
            <DetailField label="Richtung">
              {detail.direction === "INCOMING" ? "Einzahlung" : "Auszahlung"}
            </DetailField>
            <DetailField label="Betrag">
              <span className={detail.direction === "INCOMING" ? "text-[var(--status-good)]" : ""}>
                {detail.direction === "INCOMING" ? "+" : "−"}
                {formatEuro(detail.amountCents)}
              </span>
            </DetailField>
            <DetailField label="Kategorie">{detail.category}</DetailField>
            <DetailField label="Notiz">{detail.note || "—"}</DetailField>
          </>
        )}
      </DetailSheet>
    </Card>
  );
}
