// Ergebnis-Typ der Server Actions — eigene Datei, weil "use server"-Module
// ausschließlich async-Funktionen exportieren dürfen.

export interface ActionState {
  status: "idle" | "success" | "error";
  message?: string;
  // Bei Fehlern: die eingegebenen Roh-Werte, damit das Formular sie behalten kann.
  values?: Record<string, string>;
}

export const IDLE_STATE: ActionState = { status: "idle" };
