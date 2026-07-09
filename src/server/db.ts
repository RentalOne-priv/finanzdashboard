// Prisma-Client als Singleton (verhindert im Dev-Modus zu viele Verbindungen
// durch Hot-Reload). Prisma 7 braucht einen Treiber-Adapter — hier Postgres
// (Supabase) über den Transaction-Pooler (DATABASE_URL, Port 6543).
// Migrationen laufen getrennt über DIRECT_URL (siehe prisma.config.ts).

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL ist nicht gesetzt (Supabase-Transaction-Pooler-String).");
  }
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
