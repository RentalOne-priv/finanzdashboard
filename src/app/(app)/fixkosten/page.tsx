import type { FixedCostInterval } from "@/lib/liquidity/types";
import { prisma } from "@/server/db";
import { FixkostenView } from "./view";

export const dynamic = "force-dynamic";

export default async function FixkostenPage() {
  const items = await prisma.fixedCost.findMany({
    orderBy: [{ category: "asc" }, { amountCents: "desc" }],
  });
  return (
    <FixkostenView
      items={items.map((item) => ({
        id: item.id,
        name: item.name,
        amountCents: item.amountCents,
        interval: item.interval as FixedCostInterval,
        startDate: item.startDate.toISOString(),
        endDate: item.endDate?.toISOString() ?? null,
        category: item.category,
        note: item.note,
      }))}
    />
  );
}
