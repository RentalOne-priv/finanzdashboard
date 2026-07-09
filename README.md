# RentalOne · Liquiditätsplanung

Rollierende Liquiditätsplanung über 18 Monate (monatlich) für RentalOne: zeigt, wie sich der
Kontostand voraussichtlich entwickelt und **in welchem Monat die Mindestreserve unterschritten wird**.
Zahlungssicht statt Buchhaltung — alles wird nach tatsächlichem Zahlungsdatum verrechnet.

## Schnellstart

Voraussetzung: [Node.js](https://nodejs.org) ab Version 20 (installiert ist hier v24).

```bash
# 1. Abhängigkeiten installieren
npm install

# 2. Umgebungsdatei anlegen (einmalig)
cp .env.example .env
#    → AUTH_SECRET eintragen: openssl rand -base64 32

# 3. Datenbank anlegen und mit Beispieldaten füllen
npx prisma migrate dev
npx prisma db seed

# 4. Starten
npm run dev
```

Dann http://localhost:3000 öffnen und anmelden:

| Konto | Start-Passwort |
|---|---|
| jungfleisch@rental-one.de | `RentalOne2026!` |
| cofounder1@rental-one.de | `RentalOne2026!` |
| cofounder2@rental-one.de | `RentalOne2026!` |

**Passwörter ändern** (und E-Mails der Co-Founder anpassen):

```bash
npx tsx scripts/set-password.ts jungfleisch@rental-one.de "neuesSicheresPasswort" 
npx tsx scripts/set-password.ts name@rental-one.de "passwort" "Anzeigename"   # legt neue Konten an
```

Die Beispieldaten (Seed) sind nur Demo — eigene Zahlen über die Eingabe-Seiten erfassen oder
`prisma/seed.ts` anpassen. Erneutes `npx prisma db seed` **überschreibt** alle Planungsdaten
(Nutzerkonten mit geänderten Passwörtern bleiben erhalten).

## Wie gerechnet wird (keine Blackbox)

Pro Monat gilt:

```
Anfangsbestand  (= Endbestand des Vormonats)
+ Einzahlungen  (Abo-Umsatz inkl. Wachstum, terminierte Eingänge)
− Auszahlungen  (fällige Fixkosten, variable Kosten, terminierte Ausgänge)
= Endbestand    (projiziert)
```

Die wichtigsten Regeln im Detail:

- **Ist-Kontostand verankert die Kurve:** Ist für einen Monat ein tatsächlicher Kontostand
  erfasst, gilt er als Endbestand dieses Monats, und alle Folgemonate rechnen ab diesem echten
  Wert weiter (Plan/Ist-Abgleich; die Abweichung steht in der Monatsübersicht in Klammern).
  Am besten zum Monatsende erfassen.
- **Fixkosten-Intervalle:** Nicht-monatliche Posten sind in jedem Monat fällig, dessen Abstand
  zum Startmonat ein Vielfaches des Intervalls ist (vierteljährlich ab Januar → Jan, Apr, Jul, Okt).
- **Budgets sind Zeitraum-Budgets:** ein Budget = Kategorie + Betrag pro Monat + Gültigkeit
  (von–bis oder unbefristet). Zeiträume derselben Kategorie dürfen sich nicht überschneiden
  (wird beim Speichern geprüft).
- **Auszahlung je Kategorie & Monat — feste Rangfolge (nie addiert):** (1) **Ist** (erfasste
  variable Kosten), sonst (2) das **Budget**, dessen Zeitraum den Monat abdeckt, sonst
  (3) fällige **Fixkosten** der Kategorie. Ein Budget für eine Kategorie verdrängt deren Fixkosten
  — der Monatsdetail zeigt per Badge, welche Quelle gerade zählt. Terminierte Einmalzahlungen
  laufen davon getrennt und kommen immer zusätzlich dazu.
- **Umsatz-Wachstum** wirkt als Zinseszins ab dem Startmonat (5 % auf 9.800 € → 10.290 € → 10.804,50 € …).
- **Kennzahlen:** aktueller Kontostand, Net-/Gross-Burn (Ø der nächsten 6 Monate), Runway bis
  Reserve und bis 0 €, projizierter Kontostand (3/6/12 Monate). Optionale Business-KPIs
  (zuschaltbar): MRR & Wachstum, Fixkostendeckungsgrad, Budget-Ist-Abweichung.
- **Mindestreserve** ist ein fester Betrag oder „X Monatsfixkosten“ (Monats-Äquivalent aller
  aktiven Fixkosten: vierteljährliche ÷ 3, jährliche ÷ 12 usw.).
- **Ampel:** Rot = aktueller Bestand unter der Reserve oder Bestand wird im Horizont negativ.
  Gelb = Reserve wird innerhalb der Vorwarnzeit unterschritten. Grün = sonst.
- **Beträge** werden intern in ganzen Cent gerechnet (keine Rundungsfehler), Anzeige in €.

Auf dem Dashboard öffnet ein Klick auf eine Tabellenzeile oder einen Chart-Datenpunkt eine
Detailansicht; die Steuerleiste oben schaltet den Chart-Zeitraum (3/6/12/18 Monate) und den
Startmonat. Mindestreserve, Vorwarnzeit und Planungshorizont werden unter „Einstellungen“ gepflegt.
Die Budget-Seite ist ein eigenes kleines Dashboard: Kennzahlen-Kacheln oben und eine Karte pro
Budget (Status, Monatsfortschritt, Abweichung). Ein Klick auf eine Karte öffnet die Detailseite
des Budgets mit Soll/Ist-Chart, Monatstabelle und der direkten Erfassung von Ist-Kosten.

Die gesamte Rechenlogik liegt als reine, getestete Funktionen in `src/lib/liquidity/` —
ohne Datenbank- oder UI-Abhängigkeit. Tests laufen mit `npm test` (Vitest).

## Projektstruktur

```
prisma/schema.prisma        Datenmodell (SQLite lokal, Postgres-ready)
prisma/seed.ts              Beispieldaten + Login-Konten
scripts/set-password.ts     Konto anlegen / Passwort setzen
src/lib/liquidity/          Projektion + KPIs (rein, getestet: *.test.ts)
src/lib/format.ts           deutsche €-/Datums-Formatierung (Intl, de-DE)
src/server/db.ts            Prisma-Client (SQLite-Adapter)
src/server/data.ts          lädt Daten und ruft die Berechnung auf
src/server/actions.ts       Server Actions (alle Schreibzugriffe, Zod-validiert)
src/server/finom/           Andockpunkt für die Finom-API (Stub, s. u.)
src/auth.ts, auth.config.ts Login (Auth.js, E-Mail + Passwort, JWT-Sessions)
src/proxy.ts                schützt alle Seiten außer /login (Next.js 16: früher „middleware“)
src/app/(app)/              Seiten: Dashboard, Kontostand, Fixkosten, variable
                            Kosten, Einnahmen, Zahlungen, Budgets, Einstellungen
src/components/             Charts, KPI-Kacheln, Formulare, Sidebar
```

Datenfluss: UI → Server Actions → Datenbank → `getLiquidityData()` → reine Berechnungsfunktion
→ Dashboard. Die spätere Finom-Anbindung schreibt nur in dieselben Tabellen; an Logik und UI
ändert sich nichts.

## Nützliche Befehle

| Befehl | Zweck |
|---|---|
| `npm run dev` | Entwicklung starten (http://localhost:3000) |
| `npm test` | Tests der Berechnungslogik |
| `npm run build` | Produktions-Build |
| `npm run db:migrate` | Schema-Änderungen anwenden |
| `npm run db:seed` | Beispieldaten neu einspielen (überschreibt Planungsdaten!) |
| `npx prisma studio` | Datenbank im Browser ansehen |

## Ausbaustufe: Finom-Anbindung

`src/server/finom/index.ts` ist der vorbereitete, einzige Andockpunkt: `fetchCurrentBalance()`
mit echtem API-Call füllen, `FINOM_API_KEY` in die Server-Env legen (nie in Git, nie in den
Client) und `syncBalanceFromFinom()` z. B. per Cron aufrufen — der Kontostand landet dann als
Ist-Wert in derselben Tabelle wie die manuelle Eingabe.

## Ausbaustufe: Deployment (Vercel + Supabase)

Die vollständige Schritt-für-Schritt-Anleitung steht in **[DEPLOYMENT.md](DEPLOYMENT.md)** —
inklusive der Aufteilung, welche Schritte Account-Zugänge brauchen (GitHub, Supabase, Vercel)
und was davon automatisiert erledigt wird. Kurzfassung: Provider auf `postgresql` stellen,
`@prisma/adapter-pg` statt SQLite-Adapter, `DATABASE_URL`/`DIRECT_URL`/frisches `AUTH_SECRET`
als Vercel-Env, `prisma migrate deploy`, Daten aus `dev.db` übernehmen, Konten mit neuen
Passwörtern anlegen, deployen.

Weitere geplante Ausbaustufen: Szenarien (Best/Base/Worst über Wachstums-/Kosten-Parameter)
und CSV/XLSX-Export für Steuerberater und Investoren.
