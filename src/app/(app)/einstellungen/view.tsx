"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/forms/native-select";
import { centsToInputValue, formatEuroRounded } from "@/lib/format";
import { IDLE_STATE } from "@/lib/action-state";
import type { ReserveMode } from "@/lib/liquidity/types";
import { saveSettings } from "@/server/actions";

export interface SettingsValues {
  reserveMode: ReserveMode;
  reserveAmountCents: number | null;
  reserveMonths: number | null;
  warningMonths: number;
  horizonMonths: number;
  // Zur Info berechnet: aktuelles Monats-Äquivalent der Fixkosten (für die Vorschau).
  monthlyFixedCostCents: number;
}

export function EinstellungenView({ values }: { values: SettingsValues }) {
  const [state, formAction, pending] = useActionState(saveSettings, IDLE_STATE);
  const [mode, setMode] = useState<ReserveMode>(values.reserveMode);

  useEffect(() => {
    if (state.status === "success") toast.success(state.message ?? "Gespeichert.");
  }, [state]);

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Einstellungen</CardTitle>
        <CardDescription>
          Mindestreserve, Vorwarnzeit der Ampel und Planungshorizont der Projektion.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {/* key: Formular neu aufbauen, wenn gespeicherte Werte vom Server kommen */}
        <form
          key={`${values.reserveMode}|${values.reserveAmountCents}|${values.reserveMonths}|${values.warningMonths}|${values.horizonMonths}`}
          action={formAction}
          className="space-y-6"
        >
          <div className="space-y-2">
            <Label htmlFor="reserveMode">Mindestreserve festlegen als</Label>
            <NativeSelect
              id="reserveMode"
              name="reserveMode"
              value={mode}
              onChange={(event) => setMode(event.target.value as ReserveMode)}
            >
              <option value="FIXED_AMOUNT">fester Betrag</option>
              <option value="MONTHS_OF_FIXED_COSTS">Anzahl Monatsfixkosten</option>
            </NativeSelect>
          </div>

          {mode === "FIXED_AMOUNT" ? (
            <div className="space-y-2" key="fixed-amount">
              <Label htmlFor="reserveAmount">Reserve-Betrag (€)</Label>
              <Input
                id="reserveAmount"
                name="reserveAmount"
                inputMode="decimal"
                placeholder="z. B. 150.000,00"
                defaultValue={
                  values.reserveAmountCents !== null ? centsToInputValue(values.reserveAmountCents) : ""
                }
                required
              />
              <input type="hidden" name="reserveMonths" value="" />
            </div>
          ) : (
            <div className="space-y-2" key="months-of-fixed-costs">
              <Label htmlFor="reserveMonths">Anzahl Monatsfixkosten</Label>
              <Input
                id="reserveMonths"
                name="reserveMonths"
                inputMode="decimal"
                placeholder="z. B. 3"
                defaultValue={values.reserveMonths?.toString().replace(".", ",") ?? ""}
                required
              />
              <input type="hidden" name="reserveAmount" value="" />
              <p className="text-xs text-muted-foreground">
                Aktuelles Monats-Äquivalent der Fixkosten: {formatEuroRounded(values.monthlyFixedCostCents)}
                {" — "}3 Monatsfixkosten wären also{" "}
                {formatEuroRounded(values.monthlyFixedCostCents * 3)}. Der Wert passt sich automatisch an,
                wenn sich die Fixkosten ändern.
              </p>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="warningMonths">Vorwarnzeit (Monate)</Label>
              <Input
                id="warningMonths"
                name="warningMonths"
                type="number"
                min={0}
                max={24}
                defaultValue={values.warningMonths}
                required
              />
              <p className="text-xs text-muted-foreground">
                Ampel wird gelb, wenn die Reserve innerhalb dieser Zeit unterschritten wird.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="horizonMonths">Planungshorizont (Monate)</Label>
              <Input
                id="horizonMonths"
                name="horizonMonths"
                type="number"
                min={3}
                max={36}
                defaultValue={values.horizonMonths}
                required
              />
              <p className="text-xs text-muted-foreground">Wie weit die Projektion nach vorn rechnet.</p>
            </div>
          </div>

          {state.status === "error" && (
            <Alert variant="destructive">
              <AlertDescription>{state.message}</AlertDescription>
            </Alert>
          )}

          <Button type="submit" disabled={pending}>
            {pending ? "Speichert …" : "Einstellungen speichern"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
