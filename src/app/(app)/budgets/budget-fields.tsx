"use client";

// Formularfelder für Anlegen/Bearbeiten eines Budgets — gemeinsam genutzt vom
// Budget-Dashboard („Neues Budget") und der Detailseite („Bearbeiten").
// Ein Budget = Kategorie + Betrag pro Monat + Gültigkeitszeitraum.

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFormValues } from "@/components/forms/form-dialog";
import { MonthPicker } from "@/components/forms/month-picker";
import { NativeSelect } from "@/components/forms/native-select";
import { centsToInputValue } from "@/lib/format";

export interface BudgetFormItem {
  id: string;
  name: string;
  category: string;
  amountCents: number;
  startMonth: string;
  endMonth: string | null;
  note: string | null;
}

const CATEGORY_SUGGESTIONS = ["Marketing", "Reisekosten", "Events", "Software", "Bürobedarf", "Sonstiges"];

export function BudgetFields({ initial }: { initial?: BudgetFormItem }) {
  const values = useFormValues();
  const initialEnd = values.endMonth ?? initial?.endMonth ?? "";
  const [hasEnd, setHasEnd] = useState(initialEnd !== "");

  return (
    <>
      {initial && <input type="hidden" name="id" value={initial.id} />}

      <div className="space-y-2">
        <Label htmlFor="budget-name">Name (optional)</Label>
        <Input
          id="budget-name"
          name="name"
          placeholder="z. B. Marketingbudget 2026"
          defaultValue={values.name ?? initial?.name ?? ""}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="budget-category">Kategorie</Label>
        <Input
          id="budget-category"
          name="category"
          list="budget-kategorien"
          defaultValue={values.category ?? initial?.category}
          placeholder="z. B. Marketing"
          required
        />
        <datalist id="budget-kategorien">
          {CATEGORY_SUGGESTIONS.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <p className="text-xs text-muted-foreground">
          Ist-Kosten mit dieser Kategorie (Seite „Variable Kosten“) werden dem Budget zugeordnet.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="budget-amount">Betrag pro Monat (€)</Label>
        <Input
          id="budget-amount"
          name="amount"
          inputMode="decimal"
          placeholder="z. B. 3.000,00"
          defaultValue={values.amount ?? (initial ? centsToInputValue(initial.amountCents) : "")}
          required
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="budget-start">Gilt ab (Monat)</Label>
          <MonthPicker
            id="budget-start"
            name="startMonth"
            defaultValue={values.startMonth ?? initial?.startMonth}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="budget-end-mode">Gilt bis</Label>
          <NativeSelect
            id="budget-end-mode"
            value={hasEnd ? "MONTH" : "OPEN"}
            onChange={(e) => setHasEnd(e.target.value === "MONTH")}
          >
            <option value="OPEN">unbefristet</option>
            <option value="MONTH">bis einschließlich Monat …</option>
          </NativeSelect>
          {hasEnd ? (
            <MonthPicker name="endMonth" defaultValue={initialEnd || undefined} />
          ) : (
            <input type="hidden" name="endMonth" value="" />
          )}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="budget-note">Notiz (optional)</Label>
        <Input id="budget-note" name="note" defaultValue={values.note ?? initial?.note ?? ""} />
      </div>
    </>
  );
}
