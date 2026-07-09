"use server";

// Server Actions: die einzige Stelle, an der die UI in die Datenbank schreibt.
// Jede Action validiert die Formulardaten mit Zod (deutsche Betragseingabe wird
// hier in Cent umgerechnet) und lädt danach die betroffenen Seiten neu.

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { formatMonth, parseEuroInput } from "@/lib/format";
import { isValidMonthKey } from "@/lib/liquidity/month";
import { FIXED_COST_INTERVALS, PAYMENT_DIRECTIONS, RESERVE_MODES } from "@/lib/liquidity/types";
import { prisma } from "./db";

// --- Gemeinsame Feld-Schemas -------------------------------------------------

// "1.234,56" → 123456 Cent
const euroField = (options?: { allowNegative?: boolean }) =>
  z
    .string()
    .trim()
    .min(1, "Bitte einen Betrag angeben.")
    .transform((value, ctx) => {
      const cents = parseEuroInput(value);
      if (cents === null) {
        ctx.addIssue({ code: "custom", message: "Ungültiger Betrag — bitte z. B. 1.234,56 eingeben." });
        return z.NEVER;
      }
      if (!options?.allowNegative && cents < 0) {
        ctx.addIssue({ code: "custom", message: "Der Betrag darf nicht negativ sein." });
        return z.NEVER;
      }
      return cents;
    });

const monthField = z
  .string()
  .trim()
  .refine(isValidMonthKey, "Bitte einen Monat wählen.");

// "JJJJ-MM-TT" (input type="date") → Date (UTC-Mitternacht)
const dateField = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Bitte ein Datum wählen.")
  .transform((value) => new Date(`${value}T00:00:00Z`));

const optionalDateField = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (value === "") return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      ctx.addIssue({ code: "custom", message: "Ungültiges Datum." });
      return z.NEVER;
    }
    return new Date(`${value}T00:00:00Z`);
  });

const nameField = z.string().trim().min(1, "Bitte eine Bezeichnung angeben.").max(200);
const categoryField = z.string().trim().min(1, "Bitte eine Kategorie angeben.").max(100);
const noteField = z
  .string()
  .trim()
  .max(500)
  .transform((value) => (value === "" ? null : value));
const idField = z.string().trim().min(1);
// Beim Anlegen fehlt das id-Feld ganz — deshalb optional.
const optionalIdField = z
  .string()
  .optional()
  .transform((value) => {
    const trimmed = value?.trim() ?? "";
    return trimmed === "" ? null : trimmed;
  });

function formDataToObject(formData: FormData): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") result[key] = value;
  }
  return result;
}

function errorState(error: unknown, values?: Record<string, string>): ActionState {
  if (error instanceof z.ZodError) {
    return { status: "error", message: error.issues[0]?.message ?? "Ungültige Eingabe.", values };
  }
  console.error(error);
  return { status: "error", message: "Speichern fehlgeschlagen. Bitte erneut versuchen.", values };
}

function revalidateAll(path: string) {
  revalidatePath("/");
  revalidatePath(path);
}

// --- Kontostand (Ist) ---------------------------------------------------------

const actualBalanceSchema = z.object({
  id: optionalIdField,
  month: monthField,
  date: dateField,
  amount: euroField({ allowNegative: true }),
  note: noteField,
});

export async function saveActualBalance(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const raw = formDataToObject(formData);
  try {
    const data = actualBalanceSchema.parse(raw);
    const payload = {
      month: data.month,
      date: data.date,
      amountCents: data.amount,
      note: data.note,
    };
    if (data.id) {
      await prisma.actualBalance.update({ where: { id: data.id }, data: payload });
    } else {
      // Pro Monat gibt es genau einen Ist-Wert — erneutes Erfassen überschreibt ihn.
      await prisma.actualBalance.upsert({
        where: { month: data.month },
        create: payload,
        update: payload,
      });
    }
    revalidateAll("/kontostand");
    return { status: "success", message: "Kontostand gespeichert." };
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return { status: "error", message: "Für diesen Monat existiert bereits ein Eintrag.", values: raw };
    }
    return errorState(error, raw);
  }
}

export async function deleteActualBalance(id: string): Promise<ActionState> {
  try {
    await prisma.actualBalance.delete({ where: { id: idField.parse(id) } });
    revalidateAll("/kontostand");
    return { status: "success", message: "Eintrag gelöscht." };
  } catch (error) {
    return errorState(error);
  }
}

// --- Fixkosten ------------------------------------------------------------------

const fixedCostSchema = z
  .object({
    id: optionalIdField,
    name: nameField,
    amount: euroField(),
    interval: z.enum(FIXED_COST_INTERVALS),
    startDate: dateField,
    endDate: optionalDateField,
    category: categoryField,
    note: noteField,
  })
  .refine((data) => data.endDate === null || data.endDate >= data.startDate, {
    message: "Das Enddatum darf nicht vor dem Startdatum liegen.",
  });

export async function saveFixedCost(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const raw = formDataToObject(formData);
  try {
    const data = fixedCostSchema.parse(raw);
    const payload = {
      name: data.name,
      amountCents: data.amount,
      interval: data.interval,
      startDate: data.startDate,
      endDate: data.endDate,
      category: data.category,
      note: data.note,
    };
    if (data.id) {
      await prisma.fixedCost.update({ where: { id: data.id }, data: payload });
    } else {
      await prisma.fixedCost.create({ data: payload });
    }
    revalidateAll("/fixkosten");
    return { status: "success", message: "Fixkosten-Position gespeichert." };
  } catch (error) {
    return errorState(error, raw);
  }
}

export async function deleteFixedCost(id: string): Promise<ActionState> {
  try {
    await prisma.fixedCost.delete({ where: { id: idField.parse(id) } });
    revalidateAll("/fixkosten");
    return { status: "success", message: "Eintrag gelöscht." };
  } catch (error) {
    return errorState(error);
  }
}

// --- Variable Kosten ---------------------------------------------------------------

const variableCostSchema = z.object({
  id: optionalIdField,
  month: monthField,
  category: categoryField,
  amount: euroField(),
  isActual: z
    .string()
    .optional()
    .transform((value) => value === "on" || value === "true"),
  note: noteField,
});

export async function saveVariableCost(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const raw = formDataToObject(formData);
  try {
    const data = variableCostSchema.parse(raw);
    const payload = {
      month: data.month,
      category: data.category,
      amountCents: data.amount,
      isActual: data.isActual,
      note: data.note,
    };
    if (data.id) {
      await prisma.variableCost.update({ where: { id: data.id }, data: payload });
    } else {
      await prisma.variableCost.create({ data: payload });
    }
    revalidateAll("/variable-kosten");
    // Ist-Kosten fließen in Budget-Übersicht und -Detailseiten ein.
    revalidatePath("/budgets", "layout");
    return { status: "success", message: "Variable Kosten gespeichert." };
  } catch (error) {
    return errorState(error, raw);
  }
}

export async function deleteVariableCost(id: string): Promise<ActionState> {
  try {
    await prisma.variableCost.delete({ where: { id: idField.parse(id) } });
    revalidateAll("/variable-kosten");
    revalidatePath("/budgets", "layout");
    return { status: "success", message: "Eintrag gelöscht." };
  } catch (error) {
    return errorState(error);
  }
}

// --- Wiederkehrende Einnahmen ---------------------------------------------------

const recurringRevenueSchema = z
  .object({
    id: optionalIdField,
    name: nameField,
    amount: euroField(),
    growthRate: z
      .string()
      .trim()
      .transform((value, ctx) => {
        if (value === "") return null;
        const normalized = Number(value.replace(",", "."));
        if (!Number.isFinite(normalized) || normalized < -100 || normalized > 100) {
          ctx.addIssue({ code: "custom", message: "Ungültige Wachstumsrate (in % pro Monat)." });
          return z.NEVER;
        }
        return normalized;
      }),
    startDate: dateField,
    endDate: optionalDateField,
    note: noteField,
  })
  .refine((data) => data.endDate === null || data.endDate >= data.startDate, {
    message: "Das Enddatum darf nicht vor dem Startdatum liegen.",
  });

export async function saveRecurringRevenue(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const raw = formDataToObject(formData);
  try {
    const data = recurringRevenueSchema.parse(raw);
    const payload = {
      name: data.name,
      monthlyAmountCents: data.amount,
      growthRatePercent: data.growthRate,
      startDate: data.startDate,
      endDate: data.endDate,
      note: data.note,
    };
    if (data.id) {
      await prisma.recurringRevenue.update({ where: { id: data.id }, data: payload });
    } else {
      await prisma.recurringRevenue.create({ data: payload });
    }
    revalidateAll("/einnahmen");
    return { status: "success", message: "Einnahme gespeichert." };
  } catch (error) {
    return errorState(error, raw);
  }
}

export async function deleteRecurringRevenue(id: string): Promise<ActionState> {
  try {
    await prisma.recurringRevenue.delete({ where: { id: idField.parse(id) } });
    revalidateAll("/einnahmen");
    return { status: "success", message: "Eintrag gelöscht." };
  } catch (error) {
    return errorState(error);
  }
}

// --- Terminierte Zahlungen ------------------------------------------------------

const scheduledPaymentSchema = z.object({
  id: optionalIdField,
  name: nameField,
  amount: euroField(),
  direction: z.enum(PAYMENT_DIRECTIONS),
  dueDate: dateField,
  category: categoryField,
  note: noteField,
});

export async function saveScheduledPayment(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const raw = formDataToObject(formData);
  try {
    const data = scheduledPaymentSchema.parse(raw);
    const payload = {
      name: data.name,
      amountCents: data.amount,
      direction: data.direction,
      dueDate: data.dueDate,
      category: data.category,
      note: data.note,
    };
    if (data.id) {
      await prisma.scheduledPayment.update({ where: { id: data.id }, data: payload });
    } else {
      await prisma.scheduledPayment.create({ data: payload });
    }
    revalidateAll("/zahlungen");
    return { status: "success", message: "Zahlung gespeichert." };
  } catch (error) {
    return errorState(error, raw);
  }
}

export async function deleteScheduledPayment(id: string): Promise<ActionState> {
  try {
    await prisma.scheduledPayment.delete({ where: { id: idField.parse(id) } });
    revalidateAll("/zahlungen");
    return { status: "success", message: "Eintrag gelöscht." };
  } catch (error) {
    return errorState(error);
  }
}

// --- Einstellungen -----------------------------------------------------------------

const settingsSchema = z
  .object({
    reserveMode: z.enum(RESERVE_MODES),
    reserveAmount: z.string().trim(),
    reserveMonths: z.string().trim(),
    warningMonths: z.coerce.number().int().min(0).max(24),
    horizonMonths: z.coerce.number().int().min(3).max(36),
  })
  .transform((data, ctx) => {
    let reserveAmountCents: number | null = null;
    let reserveMonths: number | null = null;
    if (data.reserveMode === "FIXED_AMOUNT") {
      reserveAmountCents = parseEuroInput(data.reserveAmount);
      if (reserveAmountCents === null || reserveAmountCents < 0) {
        ctx.addIssue({ code: "custom", message: "Bitte einen gültigen Reserve-Betrag angeben." });
        return z.NEVER;
      }
    } else {
      reserveMonths = Number(data.reserveMonths.replace(",", "."));
      if (!Number.isFinite(reserveMonths) || reserveMonths <= 0 || reserveMonths > 24) {
        ctx.addIssue({ code: "custom", message: "Bitte eine gültige Anzahl Monatsfixkosten angeben." });
        return z.NEVER;
      }
    }
    return {
      reserveMode: data.reserveMode,
      reserveAmountCents,
      reserveMonths,
      warningMonths: data.warningMonths,
      horizonMonths: data.horizonMonths,
    };
  });

export async function saveSettings(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const raw = formDataToObject(formData);
  try {
    const data = settingsSchema.parse(raw);
    await prisma.appSettings.upsert({
      where: { id: 1 },
      create: { id: 1, ...data },
      update: data,
    });
    revalidateAll("/einstellungen");
    return { status: "success", message: "Einstellungen gespeichert." };
  } catch (error) {
    return errorState(error, raw);
  }
}

// --- Budgets -----------------------------------------------------------------------

// Optionaler Monat (leer = unbefristet).
const optionalMonthField = z
  .string()
  .optional()
  .transform((value, ctx) => {
    const trimmed = value?.trim() ?? "";
    if (trimmed === "") return null;
    if (!isValidMonthKey(trimmed)) {
      ctx.addIssue({ code: "custom", message: "Ungültiger Monat." });
      return z.NEVER;
    }
    return trimmed;
  });

const budgetSchema = z
  .object({
    id: optionalIdField,
    name: z.string().trim().max(200),
    category: categoryField,
    amount: euroField(),
    startMonth: monthField,
    endMonth: optionalMonthField,
    note: noteField,
  })
  .refine((data) => data.endMonth === null || data.endMonth >= data.startMonth, {
    message: "Der End-Monat darf nicht vor dem Start-Monat liegen.",
  });

// Budgets werden auch von den Detailseiten (/budgets/[id]) gelesen.
function revalidateBudgets() {
  revalidatePath("/");
  revalidatePath("/budgets", "layout");
}

export async function saveBudget(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const raw = formDataToObject(formData);
  try {
    const data = budgetSchema.parse(raw);

    // Zeiträume derselben Kategorie dürfen sich nicht überschneiden — sonst
    // wäre nicht eindeutig, welches Budget einen Monat bestimmt.
    const others = await prisma.budget.findMany({
      where: { category: data.category, ...(data.id ? { id: { not: data.id } } : {}) },
    });
    const overlapping = others.find(
      (b) =>
        (b.endMonth === null || data.startMonth <= b.endMonth) &&
        (data.endMonth === null || b.startMonth <= data.endMonth),
    );
    if (overlapping) {
      return {
        status: "error",
        message: `Der Zeitraum überschneidet sich mit „${overlapping.name}“ (${formatMonth(overlapping.startMonth)}${overlapping.endMonth ? ` – ${formatMonth(overlapping.endMonth)}` : " – unbefristet"}). Zeiträume derselben Kategorie dürfen sich nicht überschneiden.`,
        values: raw,
      };
    }

    const payload = {
      name: data.name === "" ? data.category : data.name,
      category: data.category,
      amountCents: data.amount,
      startMonth: data.startMonth,
      endMonth: data.endMonth,
      note: data.note,
    };
    if (data.id) {
      await prisma.budget.update({ where: { id: data.id }, data: payload });
    } else {
      await prisma.budget.create({ data: payload });
    }
    revalidateBudgets();
    return { status: "success", message: "Budget gespeichert." };
  } catch (error) {
    return errorState(error, raw);
  }
}

export async function deleteBudget(id: string): Promise<ActionState> {
  try {
    await prisma.budget.delete({ where: { id: idField.parse(id) } });
    revalidateBudgets();
    return { status: "success", message: "Budget gelöscht." };
  } catch (error) {
    return errorState(error);
  }
}
