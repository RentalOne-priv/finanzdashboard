import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Liquiditätsplanung · RentalOne",
  description: "Rollierende 18-Monats-Liquiditätsplanung für RentalOne",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="de"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      // Browser-Erweiterungen (z. B. Content-Filter) fügen Attribute am <html>
      // ein, bevor React hydriert — das unterdrückt die dadurch ausgelöste,
      // harmlose Hydration-Warnung. Betrifft nur dieses Element.
      suppressHydrationWarning
    >
      <body className="min-h-full">
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
