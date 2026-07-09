// Prisma-Client als Singleton (verhindert im Dev-Modus zu viele Verbindungen
// durch Hot-Reload). Prisma 7 braucht einen Treiber-Adapter — lokal SQLite.
//
// Umstieg auf Supabase-Postgres beim Deployment:
//   1. In prisma/schema.prisma den Provider auf "postgresql" stellen.
//   2. DATABASE_URL in der Server-Env auf den Supabase-Connection-String setzen.
//   3. Diesen Adapter durch @prisma/adapter-pg ersetzen.

import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient(): PrismaClient {
  const adapter = new PrismaBetterSqlite3({
    url: process.env.DATABASE_URL ?? "file:./prisma/dev.db",
  });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
