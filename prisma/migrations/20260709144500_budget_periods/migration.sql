-- Umbau des Budget-Modells: vom Monats-Modell (month = "DEFAULT" | "JJJJ-MM")
-- auf Zeitraum-Budgets (Betrag pro Monat, gültig von startMonth bis endMonth;
-- endMonth = NULL heißt unbefristet).
--
-- Bestehende Daten gehen NICHT verloren, sondern werden zusammengefasst:
-- aufeinanderfolgende Monate derselben Kategorie mit gleichem Betrag ergeben
-- ein Zeitraum-Budget (z. B. Juli–Dez 2026 à 3.000 €). "DEFAULT"-Budgets werden
-- zu unbefristeten Budgets ab dem Monat der Migration.

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Budget" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "startMonth" TEXT NOT NULL,
    "endMonth" TEXT,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- Monats-Budgets ("JJJJ-MM") zu Zeiträumen zusammenfassen (Gaps-and-Islands:
-- Monatsindex minus laufender Nummer ist innerhalb einer lückenlosen Serie konstant).
INSERT INTO "new_Budget" ("id", "name", "category", "amountCents", "startMonth", "endMonth", "note", "createdAt", "updatedAt")
SELECT
    lower(hex(randomblob(16))),
    "category" || ' ' || substr(MIN("month"), 1, 4),
    "category",
    "amountCents",
    MIN("month"),
    MAX("month"),
    MIN("note"),
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM (
    SELECT
        "category",
        "amountCents",
        "month",
        "note",
        (CAST(substr("month", 1, 4) AS INTEGER) * 12 + CAST(substr("month", 6, 2) AS INTEGER))
          - ROW_NUMBER() OVER (PARTITION BY "category", "amountCents" ORDER BY "month") AS "island"
    FROM "Budget"
    WHERE "month" <> 'DEFAULT'
)
GROUP BY "category", "amountCents", "island";

-- "DEFAULT"-Budgets (monatlicher Standardwert) werden zu unbefristeten Budgets
-- ab dem Monat, in dem diese Migration läuft.
INSERT INTO "new_Budget" ("id", "name", "category", "amountCents", "startMonth", "endMonth", "note", "createdAt", "updatedAt")
SELECT
    lower(hex(randomblob(16))),
    "category",
    "category",
    "amountCents",
    strftime('%Y-%m', 'now'),
    NULL,
    "note",
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "Budget"
WHERE "month" = 'DEFAULT';

DROP TABLE "Budget";
ALTER TABLE "new_Budget" RENAME TO "Budget";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
