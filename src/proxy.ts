// Schützt die gesamte App: ohne gültige Session wird auf /login umgeleitet
// (Logik im authorized-Callback in src/auth.config.ts). Nutzt bewusst nur die
// Edge-sichere Konfiguration ohne Prisma.
//
// Next.js 16: heißt jetzt "proxy" (früher "middleware") — gleiche Funktion,
// läuft vor jeder passenden Anfrage.

import NextAuth from "next-auth";
import { authConfig } from "./auth.config";

export default NextAuth(authConfig).auth;

export const config = {
  // Alles außer Auth-API, statischen Dateien und Assets.
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon\\.ico|.*\\.png$).*)"],
};
