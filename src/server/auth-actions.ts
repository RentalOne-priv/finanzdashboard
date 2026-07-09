"use server";

// Login/Logout als Server Actions — genutzt von der Login-Seite und der Sidebar.

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";

export async function authenticate(
  _prev: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  try {
    await signIn("credentials", formData); // leitet bei Erfolg weiter
  } catch (error) {
    if (error instanceof AuthError) {
      return "E-Mail oder Passwort ist falsch.";
    }
    throw error; // Next.js-Redirects laufen als Exception durch — nicht schlucken
  }
}

export async function logout(): Promise<void> {
  await signOut({ redirectTo: "/login" });
}
