# ITSol SmartHome – Website mit WebShop & Live-Dashboard

Azubi-Projekt „SmartHome" (LS-SmartHome, it.schule stuttgart): Website zum C#-Projekt „UniversalServer" mit Startseite, Demo-Shop, Dashboard, Live-Überwachung, Alarmen und Admin-Bereich.
Oberfläche auf Deutsch (Standard) und Englisch (Umschalter im Header), Farbthema **#026773 / #024959**, Preise in Euro, Zeiten in Europe/Berlin.

> English: see [Quick start (English)](#quick-start-english) at the end.

## Technik

- **Next.js 16** (App Router) mit **TypeScript** (strict) und React 19, läuft nur auf `127.0.0.1`.
- **SQLite** über better-sqlite3 und **Drizzle ORM**; Datei `data/smarthome.db`, Migrationen in `drizzle/`.
- **Auth.js** (Benutzername/Passwort, Rollen `admin` und `user`), **next-intl** (Sprache per Cookie), **zod** für jede Eingabe, **Recharts** für Diagramme.
- Tests mit **Vitest** (In-Memory-SQLite), Lint mit ESLint und Prettier, CI mit GitHub Actions.

## Struktur

```
├── src/
│   ├── app/            Seiten und API-Routen (App Router)
│   ├── components/     React-Komponenten (Header, RoomTile, ReadingsChart, ...)
│   ├── hooks/          Client-Hooks (usePolledData, useCart, ...)
│   ├── lib/            Abfragen, Validierung (zod), Formatierung, Sicherheit
│   ├── db/             Drizzle-Schema, Datenbank-Client, Testdaten
│   ├── i18n/           next-intl-Konfiguration
│   ├── auth.ts         Auth.js-Konfiguration
│   ├── proxy.ts        Zugriffsschutz und Sicherheits-Header
│   └── instrumentation.ts  startet den Sensor-Simulator
├── messages/           UI-Texte (de.json, en.json)
├── drizzle/            SQL-Migrationen
├── scripts/            migrate.ts, seed.ts, create-admin.ts
└── .env.example        Vorlage für .env.local
```

## Seiten

| Seite                  | Zugriff       | Inhalt                                                           |
| ---------------------- | ------------- | ---------------------------------------------------------------- |
| `/`                    | öffentlich    | Startseite                                                       |
| `/shop`, `/cart`       | öffentlich    | Demo-Shop und Warenkorb (localStorage, nur Produkt-ID und Menge) |
| `/login`               | öffentlich    | Anmeldung                                                        |
| `/dashboard`           | angemeldet    | Raumkacheln, Verlauf, Statistik, CSV-Export                      |
| `/live`                | angemeldet    | Rohe Messwerte, Aktualisierung alle 5 Sekunden                   |
| `/alerts`              | angemeldet    | Alarme ansehen und bestätigen                                    |
| `/checkout`, `/orders` | angemeldet    | Demo-Bestellung (keine Zahlung) und eigene Bestellungen          |
| `/admin/...`           | Rolle `admin` | Einstellungen, Räume, Sensoren, Grenzwerte, Bestellungen         |

## Voraussetzungen

- Node.js 22 oder neuer
- Kein Datenbank-Server nötig (SQLite-Datei)

## Installation

```bash
# 1. Abhängigkeiten installieren
npm install

# 2. Konfiguration anlegen und Werte eintragen
cp .env.example .env.local        # Windows: copy .env.example .env.local

# 3. Datenbank anlegen (data/smarthome.db)
npm run db:migrate

# 4. Ersten Admin anlegen (fragt Benutzername und Passwort ab, keine Standard-Zugangsdaten)
npm run create-admin

# 5. (Optional) Testdaten: 5 Räume, 3 Sensoren, 5 Produkte, 7 Tage Messwerte.
#    Idempotent: legt nur an, was fehlt, und kann beliebig oft laufen.
npm run seed

# 6. Starten
npm run dev                       # Entwicklung
npm run build && npm start        # Produktion
```

Danach im Browser öffnen: **http://127.0.0.1:3000**

### Konfiguration (`.env.local`)

| Variable         | Pflicht           | Bedeutung                                                                |
| ---------------- | ----------------- | ------------------------------------------------------------------------ |
| `AUTH_SECRET`    | ja (zur Laufzeit) | Mindestens 32 Zeichen, z. B. `openssl rand -base64 33`                   |
| `DATABASE_PATH`  | nein              | Pfad der SQLite-Datei, Standard `./data/smarthome.db`                    |
| `INGEST_API_KEY` | nein              | Mindestens 16 Zeichen; ohne Schlüssel ist `POST /api/ingest` deaktiviert |
| `TRUST_PROXY`    | nein              | `true` nur hinter einem vertrauenswürdigen Reverse Proxy                 |

`.env.local` wird nie eingecheckt; der Pre-Commit-Hook blockiert `.env*`-Dateien, Datenbankdateien und erkannte Geheimnisse.

### Datenquelle

Messwerte kommen entweder vom C#-SmartHomeServer über `POST /api/ingest`, vom eingebauten Simulator oder von beiden. Ein Admin stellt das unter `/admin/settings` ein (Standard: `ingest`).

## Prüfen (Lint, Typecheck, Tests, Build)

```bash
.claude/scripts/check.sh   # alles zusammen, Exit 0 = grün (braucht keine Geheimnisse und keine Datenbankdatei)
npm run lint               # ESLint + Prettier-Check
npm run typecheck          # tsc
npm test                   # Vitest mit In-Memory-SQLite
npm run format             # Code automatisch formatieren
```

## CI und GitHub-Einstellungen

Die CI (`.github/workflows/check.yml`) führt `.claude/scripts/check.sh` (Lint, Typecheck, Tests, Build) bei jedem Pull Request und bei Pushes auf `main` aus. Dependabot (`.github/dependabot.yml`) prüft npm und GitHub Actions wöchentlich.

### Manuelle Einstellungen (einmalig, Repo-Owner)

1. Settings > Branches: Branch-Protection-Regel für `main` anlegen. Pull Request verlangen, den Status-Check `check` (Workflow CI) als Pflicht setzen und "Require branches to be up to date" aktivieren.
2. Settings > Code security: "Secret scanning" und "Push protection" aktivieren.
3. Dependabot alerts aktivieren.

## API-Endpunkte

| Endpunkt                                               | Antwort (JSON)                                                                                                         | Beschreibung                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/rooms`                                       | `[{ id, name }]`                                                                                                       | Alle Räume                                                                                                                                                                                                                                                                          |
| `GET /api/sensors`                                     | `[{ id, name, type, roomId, roomName, lastSeenAt }]`                                                                   | Alle Sensoren; `roomId`/`roomName` sind `null` ohne Raum                                                                                                                                                                                                                            |
| `GET /api/readings/latest`                             | `[{ roomId, roomName, sensorId, sensorName, ts, temperature, humidity, pressure, sensorStatus }]`                      | Neuester Messwert je Sensor; Räume ohne Sensor oder Messwert mit `null`-Werten, Sensoren ohne Raum mit `roomId: null`. `sensorStatus` ist `online`, `offline` oder `never` (Sensor nie gesehen), `null` bei Räumen ohne Sensor; offline nach `offlineTimeoutMinutes` ohne Messwert. |
| `GET /api/readings?hours=24&roomId=`                   | `{ bucketSeconds, points: [{ sensorId, roomId, roomName, bucketStart, temperature, humidity, pressure }] }`            | Verlauf, gemittelt je Sensor und Zeitfenster (mind. 900 s, max. ca. 400 Punkte); `hours` 1-720 (begrenzt)                                                                                                                                                                           |
| `GET /api/readings/live?minutes=60&limit=1000&roomId=` | `[{ id, sensorId, roomId, ts, temperature, humidity, pressure }]`                                                      | Rohe Messwerte, neueste zuerst; `minutes` 5-1440, `limit` 1-10000 (begrenzt)                                                                                                                                                                                                        |
| `GET /api/readings/export.csv?roomId=&from=&to=`       | CSV-Datei (`text/csv`)                                                                                                 | Rohe Messwerte als Download; `roomId` optional (sonst alle Räume), `from`/`to` in ms (Standard: letzte 7 Tage, höchstens 90 Tage, `from` > `to` oder mehr als 200000 Zeilen ergibt 400, unbekannter Raum 404); `;` und Dezimalkomma bei Deutsch, `,` und Punkt bei Englisch         |
| `GET /api/stats?hours=24&roomId=`                      | `[{ sensorId, roomId, roomName, count, temperature: { min, max, avg }, humidity, pressure }]`                          | Min/Max/Durchschnitt je Sensor; `hours` 1-2160 (begrenzt)                                                                                                                                                                                                                           |
| `GET /api/alerts?status=open&limit=50`                 | `{ alerts: [{ id, sensorId, sensorName, roomId, roomName, metric, value, min, max, ts, acknowledgedAt }], openCount }` | Alarme, neueste zuerst; `status` open/acknowledged/all (Standard open), `limit` 1-200 (begrenzt); `openCount` = alle offenen Alarme. Bestätigen nur über die Seite `/alerts`                                                                                                        |
| `GET /api/status`                                      | `{ db: "ok" }` oder `{ db: "offline" }`                                                                                | Prüft die Datenbank-Verbindung                                                                                                                                                                                                                                                      |
| `POST /api/ingest`                                     | `{ id, sensorId, ts }`                                                                                                 | Speichert einen Messwert (Bearer-Schlüssel, siehe Ingest-Schnittstelle)                                                                                                                                                                                                             |

Fehler bei den Datenrouten: `500 { error, code }`; ungültige Eingaben: `400 { error, code }`. Zahlen außerhalb des erlaubten Bereichs werden begrenzt; nicht numerische Werte (`abc`, `12x`) und ein ungültiges `roomId` ergeben `400`.

### Ingest-Schnittstelle für den C#-SmartHomeServer

`POST /api/ingest` speichert einen Messwert und ist der einzige Schreibweg für Messwerte. Der Schlüssel steht als `INGEST_API_KEY` (mindestens 16 Zeichen) in der `.env.local`; ohne Schlüssel ist die Route deaktiviert.

- Header: `Authorization: Bearer <INGEST_API_KEY>` (Vergleich in konstanter Zeit).
- Body: JSON, höchstens 4096 Bytes.
  - `sensorId`: ganze Zahl > 0.
  - `temperature` (-40 bis 85), `humidity` (0 bis 100), `pressure` (300 bis 1100 hPa): jeweils optional oder `null`, mindestens ein Wert ist Pflicht.
  - `ts`: optional, Epoch-Millisekunden, höchstens 7 Tage alt und höchstens 5 Minuten in der Zukunft (Standard: jetzt).
- Werte außerhalb der Bereiche werden abgelehnt, nicht begrenzt.
- Prüfreihenfolge: 503, 429, 401, 409, 413, 400, 404/201.
- Die Datenquelle (`dataSource`: `ingest`, `simulator` oder `both`) stellt ein Admin unter `/admin/settings` ein; bei `simulator` lehnt die Route Messwerte mit 409 ab.
- Ein Sensor gilt als offline, wenn sein letzter Messwert länger als `offlineTimeoutMinutes` (1-1440, Standard 30) zurückliegt; auch einstellbar unter `/admin/settings`.

| Status | Antwort (JSON)                                    | Bedeutung                                                   |
| ------ | ------------------------------------------------- | ----------------------------------------------------------- |
| 201    | `{ id, sensorId, ts }`                            | Messwert gespeichert, `lastSeenAt` des Sensors aktualisiert |
| 400    | `{ error, code: "invalid_input" }`                | Ungültiges JSON oder ungültige Werte                        |
| 401    | `{ error, code: "unauthorized" }`                 | Schlüssel fehlt oder ist falsch                             |
| 404    | `{ error, code: "sensor_not_found" }`             | Unbekannte `sensorId`                                       |
| 409    | `{ error, code: "ingest_disabled_by_mode" }`      | Datenquelle ist "Nur Simulator"                             |
| 413    | `{ error, code: "payload_too_large" }`            | Body größer als 4096 Bytes                                  |
| 429    | `{ error, code: "rate_limited" }` + `Retry-After` | Mehr als 120 Anfragen pro Minute je IP                      |
| 503    | `{ error, code: "ingest_disabled" }`              | `INGEST_API_KEY` ist nicht gesetzt                          |

Beispiel mit curl:

```bash
curl -X POST http://localhost:3000/api/ingest \
  -H "Authorization: Bearer $INGEST_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"sensorId":1,"temperature":21.5,"humidity":48,"pressure":1013}'
```

Beispiel in C# (Schlüssel aus der Konfiguration, nicht im Code):

```csharp
var apiKey = configuration["IngestApiKey"]
    ?? throw new InvalidOperationException("IngestApiKey fehlt in der Konfiguration");
using var client = new HttpClient { BaseAddress = new Uri("http://localhost:3000") };
client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);

var reading = new { sensorId = 1, temperature = 21.5, humidity = 48, pressure = 1013 };
var response = await client.PostAsJsonAsync("/api/ingest", reading);
response.EnsureSuccessStatusCode();
```

### Zugriffsschutz

- Öffentlich: `/`, `/shop`, `/cart`, `/login`, `/api/status`, `/api/ingest` (eigene Schlüsselprüfung) und `/api/auth/*`.
- Alle anderen `/api/*`-Routen liefern ohne Anmeldung `401`.
- `/dashboard`, `/live`, `/alerts`, `/checkout`, `/orders` und `/admin` leiten ohne Anmeldung auf `/login` um.
- `/admin` und `/api/admin/*` sind nur für die Rolle `admin` erreichbar (sonst `403`).
- Login: höchstens 5 Versuche pro 15 Minuten je Benutzername (unabhängig von der IP, Groß-/Kleinschreibung egal) und zusätzlich je IP und Benutzername.
- `X-Forwarded-For` wird nur beachtet, wenn `TRUST_PROXY=true` gesetzt ist (nur hinter einem vertrauenswürdigen Reverse Proxy); sonst zählen alle Anfragen als eine IP.
- Sicherheits-Header: CSP mit Nonce, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`.

## Hinweise

- Wohnzimmer und Schlafzimmer haben absichtlich keinen Sensor und erscheinen als Kachel „keine Daten".
- Verläufe werden serverseitig gemittelt (mindestens 900 s je Punkt, höchstens ca. 400 Punkte je Raum); die Live-Seite zeigt rohe Werte.
- Bestellungen sind eine Demo ohne Zahlung. Preise kommen immer aus der Datenbank, nie aus dem Warenkorb.
- Schema ändern: `src/db/schema.ts` bearbeiten, `npm run db:generate`, den Ordner `drizzle/` committen.

## Quick start (English)

Website for the "SmartHome" school project: landing page, demo shop, dashboard, live monitor, alerts and admin area. Next.js 16, TypeScript, SQLite (Drizzle), Auth.js, next-intl (German default, English via the header switch).

```bash
npm install
cp .env.example .env.local   # set AUTH_SECRET (32+ chars); INGEST_API_KEY optional
npm run db:migrate
npm run create-admin
npm run seed                 # optional test data
npm run dev                  # http://127.0.0.1:3000
```

The C# SmartHomeServer sends readings with `POST /api/ingest` and `Authorization: Bearer <INGEST_API_KEY>`; the contract (fields, ranges, status codes) is in the section "Ingest-Schnittstelle" above. `.claude/scripts/check.sh` runs lint, typecheck, tests and build.
