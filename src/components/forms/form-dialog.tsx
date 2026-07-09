"use client";

// Wiederverwendbarer Dialog für Anlegen/Bearbeiten: kapselt useActionState,
// Fehleranzeige, Erfolgs-Toast und das Schließen nach dem Speichern.
// Die Feld-Inputs kommen als children von der jeweiligen Entitäts-Ansicht.
//
// Nach einem Validierungsfehler setzt React das Formular zurück; damit die
// Eingaben nicht verloren gehen, stellt der Dialog die eingereichten Roh-Werte
// über einen Context bereit (useFormValues) — die Felder nutzen sie als Default.

import { createContext, useActionState, useContext, useState } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { ActionState } from "@/lib/action-state";
import { IDLE_STATE } from "@/lib/action-state";

const FormValuesContext = createContext<Record<string, string>>({});

// Zuletzt eingereichte (fehlgeschlagene) Formularwerte — für defaultValue der Felder.
export function useFormValues(): Record<string, string> {
  return useContext(FormValuesContext);
}

interface FormDialogProps {
  title: string;
  description?: string;
  trigger: React.ReactElement;
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  submitLabel?: string;
  children: React.ReactNode;
}

export function FormDialog({
  title,
  description,
  trigger,
  action,
  submitLabel = "Speichern",
  children,
}: FormDialogProps) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    async (prev: ActionState, formData: FormData) => {
      const result = await action(prev, formData);
      if (result.status === "success") {
        toast.success(result.message ?? "Gespeichert.");
        setOpen(false);
      }
      return result;
    },
    IDLE_STATE,
  );

  // Nach einem Fehler zurückgegebene Roh-Werte; leer sonst.
  const formValues = state.status === "error" ? (state.values ?? {}) : {};
  // Der Key wechselt exakt dann, wenn sich diese Werte ändern → die Felder werden
  // im selben Render neu gemountet und übernehmen die Werte als defaultValue,
  // statt eine Warnung wegen geänderter defaultValue-Props auszulösen.
  const fieldsKey = JSON.stringify(formValues);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <form action={formAction} className="space-y-4">
          <FormValuesContext.Provider value={formValues}>
            <div key={fieldsKey} className="space-y-4">
              {children}
            </div>
          </FormValuesContext.Provider>
          {state.status === "error" && (
            <Alert variant="destructive">
              <AlertDescription>{state.message}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? "Speichert …" : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
