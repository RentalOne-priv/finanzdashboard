import type { PaymentDirection } from "@/lib/liquidity/types";
import { prisma } from "@/server/db";
import { ZahlungenView } from "./view";

export const dynamic = "force-dynamic";

export default async function ZahlungenPage() {
  const items = await prisma.scheduledPayment.findMany({ orderBy: { dueDate: "asc" } });
  return (
    <ZahlungenView
      items={items.map((item) => ({
        id: item.id,
        name: item.name,
        amountCents: item.amountCents,
        direction: item.direction as PaymentDirection,
        dueDate: item.dueDate.toISOString(),
        category: item.category,
        note: item.note,
      }))}
    />
  );
}
