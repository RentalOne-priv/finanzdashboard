import { monthlyFixedCostEquivalentCents } from "@/lib/liquidity/kpis";
import { monthKeyFromDate } from "@/lib/liquidity/month";
import type { FixedCostInterval, ReserveMode } from "@/lib/liquidity/types";
import { getSettings } from "@/server/data";
import { prisma } from "@/server/db";
import { EinstellungenView } from "./view";

export const dynamic = "force-dynamic";

export default async function EinstellungenPage() {
  const [settings, fixedCosts] = await Promise.all([getSettings(), prisma.fixedCost.findMany()]);
  const monthlyFixedCostCents = monthlyFixedCostEquivalentCents(
    fixedCosts.map((cost) => ({
      name: cost.name,
      amountCents: cost.amountCents,
      interval: cost.interval as FixedCostInterval,
      startDate: cost.startDate,
      endDate: cost.endDate,
      category: cost.category,
    })),
    monthKeyFromDate(new Date()),
  );

  return (
    <EinstellungenView
      values={{
        reserveMode: settings.reserveMode as ReserveMode,
        reserveAmountCents: settings.reserveAmountCents,
        reserveMonths: settings.reserveMonths,
        warningMonths: settings.warningMonths,
        horizonMonths: settings.horizonMonths,
        monthlyFixedCostCents,
      }}
    />
  );
}
