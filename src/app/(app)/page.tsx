// Dashboard (Startseite): nur Kennzahlen und Grafiken, keine Eingabe.
// Lädt die Daten serverseitig und übergibt ausschließlich serialisierbare
// Strukturen an die Client-Orchestrierung (Zeitraum-Steuerung, Detail-Drawer).

import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { getLiquidityData } from "@/server/data";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { rows, kpis, currentMonth, settings } = await getLiquidityData();
  return <DashboardClient rows={rows} kpis={kpis} currentMonth={currentMonth} settings={settings} />;
}
