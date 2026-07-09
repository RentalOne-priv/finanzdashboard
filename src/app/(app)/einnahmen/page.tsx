import { prisma } from "@/server/db";
import { EinnahmenView } from "./view";

export const dynamic = "force-dynamic";

export default async function EinnahmenPage() {
  const items = await prisma.recurringRevenue.findMany({ orderBy: { monthlyAmountCents: "desc" } });
  return (
    <EinnahmenView
      items={items.map((item) => ({
        id: item.id,
        name: item.name,
        monthlyAmountCents: item.monthlyAmountCents,
        growthRatePercent: item.growthRatePercent,
        startDate: item.startDate.toISOString(),
        endDate: item.endDate?.toISOString() ?? null,
        note: item.note,
      }))}
    />
  );
}
