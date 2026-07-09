// Passwort eines Kontos setzen (oder ein neues Konto anlegen).
//
//   npx tsx scripts/set-password.ts <email> <neues-passwort> [Name]
//
// Beispiel: npx tsx scripts/set-password.ts jungfleisch@rental-one.de "sicheresPasswort!"

import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./prisma/dev.db",
});
const prisma = new PrismaClient({ adapter });

async function main() {
  const [email, password, name] = process.argv.slice(2);
  if (!email || !password) {
    console.error("Aufruf: npx tsx scripts/set-password.ts <email> <neues-passwort> [Name]");
    process.exit(1);
  }
  if (password.length < 10) {
    console.error("Bitte ein Passwort mit mindestens 10 Zeichen wählen.");
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const normalizedEmail = email.trim().toLowerCase();
  const user = await prisma.user.upsert({
    where: { email: normalizedEmail },
    create: { email: normalizedEmail, name: name ?? normalizedEmail, passwordHash },
    update: { passwordHash, ...(name ? { name } : {}) },
  });
  console.log(`Passwort gesetzt für ${user.email} (${user.name}).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
