// Finom-Integrationsmodul (Andockpunkt — noch nicht angebunden).
//
// Ziel der späteren Ausbaustufe: Kontostand und Transaktionen automatisch aus
// Finom ziehen, statt sie manuell zu erfassen. Dieses Modul ist die EINZIGE
// Stelle, an der die Finom-API angesprochen wird:
//
//   1. Credentials kommen ausschließlich aus der Server-Env (.env):
//      FINOM_API_KEY — niemals im Client-Code, niemals ins Git.
//   2. `syncBalanceFromFinom()` schreibt den aktuellen Kontostand als
//      ActualBalance-Eintrag in die Datenbank — dieselbe Tabelle, die auch die
//      manuelle Eingabe nutzt. Berechnungslogik und UI bleiben unverändert.
//   3. Aufrufbar z. B. über eine Route (app/api/finom/sync) oder einen Cron-Job.

import { prisma } from "@/server/db";
import { monthKeyFromDate } from "@/lib/liquidity/month";

export interface FinomBalance {
  amountCents: number;
  bookedAt: Date;
}

export function isFinomConfigured(): boolean {
  return Boolean(process.env.FINOM_API_KEY);
}

// Aktuellen Kontostand von Finom abrufen.
// TODO (Ausbaustufe): echten API-Call implementieren, sobald API-Zugang vorliegt.
export async function fetchCurrentBalance(): Promise<FinomBalance> {
  if (!isFinomConfigured()) {
    throw new Error(
      "Finom ist nicht konfiguriert. FINOM_API_KEY in der Server-Env setzen (siehe README, Abschnitt Finom).",
    );
  }
  throw new Error("Finom-Anbindung ist noch nicht implementiert (Ausbaustufe).");
}

// Kontostand aus Finom in die Planung übernehmen: verankert den aktuellen Monat
// genau wie eine manuelle Eingabe unter „Kontostand (Ist)“.
export async function syncBalanceFromFinom(): Promise<void> {
  const balance = await fetchCurrentBalance();
  const month = monthKeyFromDate(balance.bookedAt);
  await prisma.actualBalance.upsert({
    where: { month },
    create: {
      month,
      date: balance.bookedAt,
      amountCents: balance.amountCents,
      note: "Automatisch aus Finom übernommen",
    },
    update: {
      date: balance.bookedAt,
      amountCents: balance.amountCents,
      note: "Automatisch aus Finom übernommen",
    },
  });
}
