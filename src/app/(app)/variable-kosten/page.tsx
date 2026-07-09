import { prisma } from "@/server/db";
import { VariableKostenView } from "./view";

export const dynamic = "force-dynamic";

export default async function VariableKostenPage() {
  const items = await prisma.variableCost.findMany({
    orderBy: [{ month: "desc" }, { category: "asc" }],
  });
  return (
    <VariableKostenView
      items={items.map((item) => ({
        id: item.id,
        month: item.month,
        category: item.category,
        amountCents: item.amountCents,
        isActual: item.isActual,
        note: item.note,
      }))}
    />
  );
}
