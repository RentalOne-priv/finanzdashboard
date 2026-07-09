// Seed-Skript: befüllt die Datenbank mit realistischen Beispieldaten,
// damit das Dashboard sofort etwas Sinnvolles zeigt.
// Ausführen mit: npx prisma db seed
//
// Alle Beträge in Cent (× 100).

import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL ist nicht gesetzt.");

// Schutz: Der Seed LÖSCHT alle Planungsdaten. Gegen die Produktionsdatenbank
// (Supabase) läuft er nur mit ausdrücklicher Bestätigung.
if (connectionString.includes("supabase.co") && process.env.FORCE_SEED !== "1") {
  console.error(
    "Abbruch: DATABASE_URL zeigt auf Supabase (Produktivdaten!). " +
      "Der Seed würde alle Planungsdaten überschreiben. " +
      "Wenn das wirklich gewollt ist: FORCE_SEED=1 npx prisma db seed",
  );
  process.exit(1);
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const EUR = (euros: number) => Math.round(euros * 100);

async function main() {
  // Idempotent: vorhandene Daten löschen, dann neu einfügen.
  await prisma.actualBalance.deleteMany();
  await prisma.fixedCost.deleteMany();
  await prisma.variableCost.deleteMany();
  await prisma.budget.deleteMany();
  await prisma.recurringRevenue.deleteMany();
  await prisma.scheduledPayment.deleteMany();
  await prisma.appSettings.deleteMany();

  // --- Ist-Kontostände (verankern die Kurve) --------------------------------
  await prisma.actualBalance.createMany({
    data: [
      { month: "2026-03", date: new Date("2026-03-31"), amountCents: EUR(486_200), note: "Monatsabschluss März" },
      { month: "2026-04", date: new Date("2026-04-30"), amountCents: EUR(458_900), note: "Monatsabschluss April" },
      { month: "2026-05", date: new Date("2026-05-31"), amountCents: EUR(431_750), note: "Monatsabschluss Mai" },
      { month: "2026-06", date: new Date("2026-06-30"), amountCents: EUR(407_300), note: "Monatsabschluss Juni" },
      { month: "2026-07", date: new Date("2026-07-09"), amountCents: EUR(398_150), note: "Zwischenstand Finom" },
    ],
  });

  // --- Fixkosten -------------------------------------------------------------
  await prisma.fixedCost.createMany({
    data: [
      {
        name: "Gehälter & Lohnnebenkosten (3 Gründer, 2 Devs)",
        amountCents: EUR(36_500),
        interval: "MONTHLY",
        startDate: new Date("2025-10-01"),
        category: "Personal",
      },
      {
        name: "Werkstudent Support",
        amountCents: EUR(2_100),
        interval: "MONTHLY",
        startDate: new Date("2026-03-01"),
        category: "Personal",
      },
      {
        name: "Büromiete inkl. Nebenkosten",
        amountCents: EUR(1_950),
        interval: "MONTHLY",
        startDate: new Date("2025-10-01"),
        category: "Miete",
      },
      {
        name: "Software & Cloud (Hosting, SaaS-Tools)",
        amountCents: EUR(1_150),
        interval: "MONTHLY",
        startDate: new Date("2025-10-01"),
        category: "Software",
      },
      {
        name: "Buchhaltung & Steuerberatung",
        amountCents: EUR(650),
        interval: "MONTHLY",
        startDate: new Date("2025-10-01"),
        category: "Beratung",
      },
      {
        name: "Betriebshaftpflicht",
        amountCents: EUR(420),
        interval: "SEMIANNUAL",
        startDate: new Date("2026-01-01"),
        category: "Versicherung",
      },
      {
        name: "D&O-Versicherung",
        amountCents: EUR(1_480),
        interval: "ANNUAL",
        startDate: new Date("2026-02-01"),
        category: "Versicherung",
      },
      {
        name: "Berufsgenossenschaft",
        amountCents: EUR(380),
        interval: "QUARTERLY",
        startDate: new Date("2026-01-01"),
        category: "Versicherung",
      },
    ],
  });

  // --- Variable Kosten (nur tatsächlich angefallene Ist-Werte) ---------------
  await prisma.variableCost.createMany({
    data: [
      { month: "2026-05", category: "Marketing", amountCents: EUR(2_850), isActual: true, note: "Google + LinkedIn Ads" },
      { month: "2026-06", category: "Marketing", amountCents: EUR(3_120), isActual: true, note: "Google + LinkedIn Ads" },
      { month: "2026-06", category: "Reisekosten", amountCents: EUR(640), isActual: true, note: "Kundentermine Berlin" },
    ],
  });

  // --- Budgets (Planungsebene) ----------------------------------------------
  // Ein Budget = Betrag pro Monat für eine Kategorie über einen Zeitraum
  // (endMonth = null heißt unbefristet).
  await prisma.budget.createMany({
    data: [
      {
        name: "Marketingbudget 2026",
        category: "Marketing",
        amountCents: EUR(3_000),
        startMonth: "2026-07",
        endMonth: "2026-12",
        note: "Google + LinkedIn Ads",
      },
      {
        name: "Marketingbudget 2027",
        category: "Marketing",
        amountCents: EUR(3_500),
        startMonth: "2027-01",
        endMonth: "2027-06",
        note: "Erhöht ab Jahresbeginn",
      },
      {
        name: "Reisekosten",
        category: "Reisekosten",
        amountCents: EUR(500),
        startMonth: "2026-08",
        endMonth: null,
        note: "Kundentermine",
      },
    ],
  });

  // --- Wiederkehrende Einnahmen ----------------------------------------------
  await prisma.recurringRevenue.create({
    data: {
      name: "Abo-Umsatz (MRR)",
      monthlyAmountCents: EUR(9_800),
      growthRatePercent: 5,
      startDate: new Date("2026-01-01"),
      note: "Basis Januar 2026, angenommenes Wachstum 5 % pro Monat",
    },
  });

  // --- Terminierte Zahlungen ---------------------------------------------------
  await prisma.scheduledPayment.createMany({
    data: [
      {
        name: "Investoren-Tranche (Seed-Erweiterung)",
        amountCents: EUR(150_000),
        direction: "INCOMING",
        dueDate: new Date("2026-11-15"),
        category: "Finanzierung",
      },
      {
        name: "Förderprojekt (Auszahlung Meilenstein 1)",
        amountCents: EUR(25_000),
        direction: "INCOMING",
        dueDate: new Date("2027-02-15"),
        category: "Fördermittel",
      },
      {
        name: "Umsatzsteuer-Vorauszahlung",
        amountCents: EUR(18_500),
        direction: "OUTGOING",
        dueDate: new Date("2026-09-10"),
        category: "Steuern",
      },
      {
        name: "Beratung Datenschutz / AV-Verträge",
        amountCents: EUR(7_500),
        direction: "OUTGOING",
        dueDate: new Date("2026-08-15"),
        category: "Beratung",
      },
      {
        name: "Hardware (Laptops neue Mitarbeiter)",
        amountCents: EUR(6_500),
        direction: "OUTGOING",
        dueDate: new Date("2026-10-01"),
        category: "Hardware",
      },
      {
        name: "Messestand PropTech-Konferenz",
        amountCents: EUR(4_000),
        direction: "OUTGOING",
        dueDate: new Date("2027-03-05"),
        category: "Marketing",
      },
    ],
  });

  // --- Einstellungen -----------------------------------------------------------
  await prisma.appSettings.create({
    data: {
      id: 1,
      reserveMode: "FIXED_AMOUNT",
      reserveAmountCents: EUR(150_000),
      warningMonths: 3,
      horizonMonths: 18,
    },
  });

  // --- Nutzerkonten (Login) ----------------------------------------------------
  // Start-Passwort für alle drei Konten — VOR dem Deployment unbedingt ändern:
  // npx tsx scripts/set-password.ts <email> <neues-passwort>
  const startPassword = process.env.SEED_USER_PASSWORD ?? "RentalOne2026!";
  const passwordHash = await bcrypt.hash(startPassword, 12);
  const users = [
    { email: "jungfleisch@rental-one.de", name: "M. Jungfleisch" },
    { email: "cofounder1@rental-one.de", name: "Co-Founder 1" },
    { email: "cofounder2@rental-one.de", name: "Co-Founder 2" },
  ];
  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      create: { ...user, passwordHash },
      update: {}, // bestehende Konten (inkl. geänderter Passwörter) nicht anfassen
    });
  }

  console.log("Seed abgeschlossen: Beispieldaten wurden eingefügt.");
  console.log(`Login-Konten: ${users.map((u) => u.email).join(", ")} (Start-Passwort: ${startPassword})`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
