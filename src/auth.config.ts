// Edge-sicherer Teil der Auth-Konfiguration — wird auch von der Middleware
// geladen und darf deshalb KEINE Datenbank-Imports (Prisma) enthalten.
// Der Credentials-Provider mit DB-Zugriff steckt in src/auth.ts.

import type { NextAuthConfig } from "next-auth";

export const authConfig = {
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
  callbacks: {
    // Entscheidet in der Middleware, ob eine Anfrage durchgelassen wird.
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      if (nextUrl.pathname.startsWith("/login")) return true;
      return isLoggedIn;
    },
  },
  providers: [], // wird in src/auth.ts befüllt
} satisfies NextAuthConfig;
