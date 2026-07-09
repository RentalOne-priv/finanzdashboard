import { prisma } from "@/server/db";
import { KontostandView } from "./view";

export const dynamic = "force-dynamic";

export default async function KontostandPage() {
  const items = await prisma.actualBalance.findMany({ orderBy: { month: "desc" } });
  return (
    <KontostandView
      items={items.map((item) => ({
        id: item.id,
        month: item.month,
        date: item.date.toISOString(),
        amountCents: item.amountCents,
        note: item.note,
      }))}
    />
  );
}
