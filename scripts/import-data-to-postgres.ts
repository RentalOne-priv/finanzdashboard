// Einmal-Import (Umzug auf Supabase): liest den JSON-Export der lokalen
// SQLite-Daten (scripts/export-sqlite-data.ts) und schreibt ihn nach Postgres.
// Bricht ab, wenn die Zieltabellen schon Daten enthalten (kein Doppel-Import).
//
// Aufruf: npx tsx scripts/import-data-to-postgres.ts <export.json>

import "dotenv/config";
import { readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) throw new Error("DIRECT_URL/DATABASE_URL ist nicht gesetzt.");
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

// JSON-Datumsstrings (ISO) zurück in Date-Objekte wandeln.
const asDate = (v: string | null | undefined): Date | null => (v ? new Date(v) : null);

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error("Aufruf: npx tsx scripts/import-data-to-postgres.ts <export.json>");
  const raw = JSON.parse(readFileSync(file, "utf-8"));

  const existing =
    (await prisma.actualBalance.count()) +
    (await prisma.fixedCost.count()) +
    (await prisma.variableCost.count()) +
    (await prisma.budget.count()) +
    (await prisma.recurringRevenue.count()) +
    (await prisma.scheduledPayment.count());
  if (existing > 0) {
    throw new Error(`Zieldatenbank enthält bereits ${existing} Datensätze — Import abgebrochen.`);
  }

  /* eslint-disable @typescript-eslint/no-explicit-any */
  await prisma.actualBalance.createMany({
    data: raw.actualBalances.map((r: any) => ({
      id: r.id, month: r.month, date: asDate(r.date)!, amountCents: r.amountCents, note: r.note,
      createdAt: asDate(r.createdAt)!,
    })),
  });
  await prisma.fixedCost.createMany({
    data: raw.fixedCosts.map((r: any) => ({
      id: r.id, name: r.name, amountCents: r.amountCents, interval: r.interval,
      startDate: asDate(r.startDate)!, endDate: asDate(r.endDate), category: r.category,
      note: r.note, createdAt: asDate(r.createdAt)!,
    })),
  });
  await prisma.variableCost.createMany({
    data: raw.variableCosts.map((r: any) => ({
      id: r.id, month: r.month, category: r.category, amountCents: r.amountCents,
      isActual: r.isActual, note: r.note, createdAt: asDate(r.createdAt)!,
    })),
  });
  await prisma.budget.createMany({
    data: raw.budgets.map((r: any) => ({
      id: r.id, name: r.name, category: r.category, amountCents: r.amountCents,
      startMonth: r.startMonth, endMonth: r.endMonth, note: r.note, createdAt: asDate(r.createdAt)!,
    })),
  });
  await prisma.recurringRevenue.createMany({
    data: raw.recurringRevenues.map((r: any) => ({
      id: r.id, name: r.name, monthlyAmountCents: r.monthlyAmountCents,
      growthRatePercent: r.growthRatePercent, startDate: asDate(r.startDate)!,
      endDate: asDate(r.endDate), note: r.note, createdAt: asDate(r.createdAt)!,
    })),
  });
  await prisma.scheduledPayment.createMany({
    data: raw.scheduledPayments.map((r: any) => ({
      id: r.id, name: r.name, amountCents: r.amountCents, direction: r.direction,
      dueDate: asDate(r.dueDate)!, category: r.category, note: r.note, createdAt: asDate(r.createdAt)!,
    })),
  });
  for (const s of raw.appSettings) {
    await prisma.appSettings.create({
      data: {
        id: s.id, reserveMode: s.reserveMode, reserveAmountCents: s.reserveAmountCents,
        reserveMonths: s.reserveMonths, warningMonths: s.warningMonths, horizonMonths: s.horizonMonths,
      },
    });
  }
  /* eslint-enable @typescript-eslint/no-explicit-any */

  console.log("Import abgeschlossen. Bestand in Postgres:");
  console.log(`  actualBalances:    ${await prisma.actualBalance.count()}`);
  console.log(`  fixedCosts:        ${await prisma.fixedCost.count()}`);
  console.log(`  variableCosts:     ${await prisma.variableCost.count()}`);
  console.log(`  budgets:           ${await prisma.budget.count()}`);
  console.log(`  recurringRevenues: ${await prisma.recurringRevenue.count()}`);
  console.log(`  scheduledPayments: ${await prisma.scheduledPayment.count()}`);
  console.log(`  appSettings:       ${await prisma.appSettings.count()}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
