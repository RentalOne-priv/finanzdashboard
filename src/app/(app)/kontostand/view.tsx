"use client";

import { Pencil, Plus } from "lucide-react";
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
import { DeleteButton } from "@/components/forms/delete-button";
import { FormDialog, useFormValues } from "@/components/forms/form-dialog";
import { MonthPicker } from "@/components/forms/month-picker";
import { centsToInputValue, formatDate, formatEuro, formatMonth } from "@/lib/format";
import { deleteActualBalance, saveActualBalance } from "@/server/actions";

export interface BalanceItem {
  id: string;
  month: string;
  date: string; // ISO
  amountCents: number;
  note: string | null;
}

function BalanceFields({ initial }: { initial?: BalanceItem }) {
  const values = useFormValues();
  return (
    <>
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="month">Monat</Label>
          <MonthPicker id="month" name="month" defaultValue={values.month ?? initial?.month} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="date">Stichtag</Label>
          <Input id="date" name="date" type="date" defaultValue={values.date ?? initial?.date.slice(0, 10)} required />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="amount">Kontostand (€)</Label>
        <Input
          id="amount"
          name="amount"
          inputMode="decimal"
          placeholder="z. B. 398.150,00"
          defaultValue={values.amount ?? (initial ? centsToInputValue(initial.amountCents) : "")}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="note">Notiz (optional)</Label>
        <Input id="note" name="note" defaultValue={values.note ?? initial?.note ?? ""} placeholder="z. B. Monatsabschluss" />
      </div>
    </>
  );
}

export function KontostandView({ items }: { items: BalanceItem[] }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="space-y-1.5">
          <CardTitle>Kontostand (Ist)</CardTitle>
          <CardDescription>
            Pro Monat ein tatsächlicher Kontostand (am besten zum Monatsende erfasst). Jeder Ist-Wert
            verankert die Projektion neu — ab diesem Monat rechnet die Planung mit dem echten Stand weiter.
            Später kann dieser Wert automatisch aus Finom kommen.
          </CardDescription>
        </div>
        <FormDialog
          title="Kontostand erfassen"
          description="Gibt es für den Monat schon einen Eintrag, wird er überschrieben."
          action={saveActualBalance}
          trigger={
            <Button>
              <Plus className="h-4 w-4" /> Neuer Eintrag
            </Button>
          }
        >
          <BalanceFields />
        </FormDialog>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Noch keine Ist-Kontostände erfasst. Ohne Ist-Wert startet die Projektion bei 0 € —
            bitte zuerst den aktuellen Kontostand eintragen.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Monat</TableHead>
                <TableHead>Stichtag</TableHead>
                <TableHead className="text-right">Kontostand</TableHead>
                <TableHead>Notiz</TableHead>
                <TableHead className="w-24 text-right">Aktionen</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item, index) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">
                    {formatMonth(item.month)}
                    {index === 0 && (
                      <Badge variant="outline" className="ml-2">
                        aktuell
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>{formatDate(new Date(item.date))}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {formatEuro(item.amountCents)}
                  </TableCell>
                  <TableCell className="max-w-48 truncate text-muted-foreground">{item.note}</TableCell>
                  <TableCell>
                    <span className="flex justify-end">
                      <FormDialog
                        title={`Kontostand ${formatMonth(item.month)} bearbeiten`}
                        action={saveActualBalance}
                        trigger={
                          <Button variant="ghost" size="icon" aria-label="Bearbeiten">
                            <Pencil className="h-4 w-4" />
                          </Button>
                        }
                      >
                        <BalanceFields initial={item} />
                      </FormDialog>
                      <DeleteButton
                        action={deleteActualBalance.bind(null, item.id)}
                        itemLabel={`Kontostand ${formatMonth(item.month)}`}
                      />
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
