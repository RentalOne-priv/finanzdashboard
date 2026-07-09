# Deployment: Das Dashboard online bringen (Vercel + Supabase)

> **Stand 09.07.2026:** Teil 1–2 sind größtenteils erledigt — Supabase-Projekt existiert,
> der Code läuft auf Postgres, Schema und alle echten Daten sind in Supabase, die lokale
> `.env` zeigt auf Supabase. **Noch offen:** Nutzerkonten anlegen (`scripts/set-password.ts`),
> Code zu GitHub pushen (braucht GitHub-Anmeldung) und das Vercel-Projekt anlegen (Teil 3 unten).

Ziel: Das Dashboard läuft unter einer festen Web-Adresse, alle drei Gründer können sich
von überall anmelden, und die Daten liegen sicher in einer gehosteten Postgres-Datenbank
(Supabase) statt in der lokalen Datei auf deinem Rechner.

Die drei Bausteine (alle mit kostenlosem Einstiegs-Tarif, für 3 Nutzer völlig ausreichend):

| Baustein | Aufgabe | Warum |
|---|---|---|
| **GitHub** | speichert den Code | Vercel holt sich den Code von dort; der CTO kann später daran weiterarbeiten |
| **Supabase** | gehostete Postgres-Datenbank | ersetzt die lokale Datei `prisma/dev.db` |
| **Vercel** | betreibt die Web-App | baut und hostet das Next.js-Dashboard, feste URL inklusive |

---

## Teil 1 — Das kannst nur du machen (Accounts anlegen, ~20 Minuten)

### Schritt 1: GitHub-Konto + privates Repository

1. Auf https://github.com ein Konto anlegen (falls noch keins existiert — ggf. hat der CTO schon eine RentalOne-Organisation, dann dort).
2. Oben rechts **+** → **New repository**.
3. Name: `finanz-dashboard` · Sichtbarkeit: **Private** (wichtig!) · sonst nichts ankreuzen (kein README, keine .gitignore) → **Create repository**.
4. Die angezeigte Adresse notieren, z. B. `https://github.com/DEIN-NAME/finanz-dashboard.git`.

### Schritt 2: Supabase-Projekt (die Datenbank)

1. Auf https://supabase.com mit dem GitHub-Konto anmelden → **New project**.
2. Name: `finanz-dashboard` · Region: **Frankfurt (eu-central-1)** (Datenstandort Deutschland).
3. Es wird ein **Datenbank-Passwort** erzeugt — sicher ablegen (Passwortmanager). Es steht in keiner Oberfläche mehr zum Nachschauen.
4. Nach dem Anlegen: oben auf **Connect** klicken. Dort zwei Verbindungsadressen kopieren:
   - **Transaction pooler** (Port 6543) → wird unsere `DATABASE_URL`
   - **Session pooler** oder **Direct connection** (Port 5432) → wird unsere `DIRECT_URL`
   - In beiden `[YOUR-PASSWORD]` durch das Datenbank-Passwort ersetzen.

### Schritt 3: Vercel-Konto (das Hosting)

1. Auf https://vercel.com **mit dem GitHub-Konto anmelden** (Hobby-Plan reicht).
2. Mehr ist hier zunächst nicht zu tun — das Projekt verbinden wir in Teil 2.

### Schritt 4: Zwei Angaben bereitlegen

- Die **echten E-Mail-Adressen der beiden Co-Founder** (aktuell sind Platzhalter eingetragen).
- Entscheidung: Start-Passwörter für die drei Konten — am besten lasse ich pro Konto ein
  zufälliges, starkes Passwort erzeugen, und du verteilst sie persönlich.

---

## Teil 2 — Das übernimmt Claude (mit den Angaben aus Teil 1)

Sobald die beiden Supabase-Adressen und die Repository-Adresse vorliegen:

1. **Code auf Postgres umstellen** (`prisma/schema.prisma` Provider, `@prisma/adapter-pg` in
   `src/server/db.ts` und den Skripten, Migrationen für Postgres neu erzeugen).
2. **Schema in Supabase anlegen** (`prisma migrate deploy` gegen die `DIRECT_URL`).
3. **Deine echten Daten übernehmen:** alles aus der lokalen `prisma/dev.db` (Kontostände,
   Fixkosten, Budgets, …) in die Supabase-Datenbank kopieren und den Bestand verifizieren.
4. **Konten anlegen** mit den echten E-Mails und frischen Passwörtern (`scripts/set-password.ts`).
5. **Code zu GitHub pushen** und das Repository in Vercel importieren.
6. **Umgebungsvariablen in Vercel setzen:** `DATABASE_URL`, `DIRECT_URL`, frisches `AUTH_SECRET`.
7. **Deployen und durchtesten** (Login, Dashboard, Budgets, Eingaben).

> Tipp: Wenn du in den claude.ai-Einstellungen den **Vercel-Connector** autorisierst, kann
> Claude Schritt 5–7 weitgehend selbst ausführen. Sonst geht es gemeinsam per Anleitung.

---

## Teil 3 — Vercel-Projekt anlegen (5 Minuten, einmalig)

Voraussetzung: Der Code ist zu GitHub gepusht (siehe Chat-Anleitung — z. B. per GitHub Desktop).

1. Auf https://vercel.com → **Add New… → Project** → das Repository
   `RentalOne-priv/finanzdashboard` importieren (ggf. der Vercel-App Zugriff auf die
   GitHub-Organisation geben).
2. Framework wird automatisch als **Next.js** erkannt — nichts umstellen.
3. Unter **Environment Variables** drei Einträge anlegen:
   - `DATABASE_URL` → Wert aus der lokalen `.env` kopieren (Transaction-Pooler, Port 6543)
   - `DIRECT_URL` → Wert aus der lokalen `.env` kopieren (Session-Pooler, Port 5432)
   - `AUTH_SECRET` → neu erzeugen: im Terminal `openssl rand -base64 32` ausführen und
     das Ergebnis einfügen (NICHT das lokale Secret wiederverwenden)
4. **Deploy** klicken. Nach ~2 Minuten steht die App unter `https://<projekt>.vercel.app`.
5. Anmelden und prüfen: Kontostand, Budgets, Monatsübersicht — alles muss den lokalen
   Zahlen entsprechen (gleiche Datenbank).
6. Co-Founder-Konten anlegen (lokal im Projektordner, wirkt direkt auf die Produktions-DB):
   `npx tsx scripts/set-password.ts name@rental-one.de "startpasswort" "Anzeigename"`

---

## Sicherheit — kurz und wichtig

- **Connection-Strings und das Supabase-Datenbank-Passwort sind Geheimnisse** — nur in
  Vercel-Umgebungsvariablen bzw. der lokalen `.env` ablegen (die ist von Git ausgeschlossen).
- Das Repository muss **privat** bleiben.
- Die Seed-Passwörter (`RentalOne2026!`) dürfen nie in Produktion gehen — beim Anlegen der
  Konten werden direkt neue gesetzt.
- Die lokale `prisma/dev.db` bleibt als Sicherung auf deinem Rechner, wird aber nach dem
  Umzug nicht mehr benutzt (lokale Entwicklung läuft danach ebenfalls gegen Supabase,
  der CTO kann sich später eine eigene Dev-Datenbank anlegen).
