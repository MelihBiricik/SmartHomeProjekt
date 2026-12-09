# ITSol SmartHome – Website mit WebShop & Live-Dashboard

Azubi-Projekt „SmartHome" (LS-SmartHome, it.schule stuttgart).
Website in Deutsch, Farbthema **#026773 / #024959**, Preise in Euro, Datum/Uhrzeit im deutschen Format.

## Struktur

```
smarthome-web/
├── server.js            Startpunkt: DB-Pool anlegen + Server starten
├── app.js               Express-App: API-Routen + statische Dateien (erstelleApp(pool))
├── seed.js              Testdaten-Generator (7 Tage Messwerte)
├── .env.example         Vorlage für die DB-Zugangsdaten
├── package.json
├── tests/               API-Tests (Vitest + supertest, ohne echte Datenbank)
└── public/
    ├── index.html       Startseite
    ├── shop.html        WebShop (Produktreihe SmartHome)
    ├── dashboard.html   Live-Dashboard (MiniChart, ohne CDN)
    ├── live.html        Live-Überwachung (Echtzeit, 5-Sek-Takt)
    ├── css/style.css
    └── js/              common.js · shop.js · dashboard.js · live.js · minichart.js
```

## Voraussetzungen

- Node.js (Version 18 oder neuer)
- MySQL-Server mit der Datenbank aus `smartHomeNeue.sql` (SmartHomeDB2)

## Installation

```bash
# 1. Abhängigkeiten installieren
npm install

# 2. Zugangsdaten einrichten
#    .env.example zu .env kopieren und DB_USER / DB_PASSWORD eintragen
cp .env.example .env        # Windows: copy .env.example .env

# 3. (Optional) Testdaten einspielen – 5 Räume (Bad, Küche, Kinderzimmer,
#    Wohnzimmer, Schlafzimmer), 3 Sensoren, 7 Tage Messwerte.
#    Idempotent: legt nur an, was fehlt – kann beliebig oft laufen.
npm run seed

# 4. Server starten
npm start
```

Danach im Browser öffnen: **http://localhost:3000**

## Prüfen (Lint + Tests)

```bash
npm run lint     # ESLint + Prettier-Check
npm test         # API-Tests mit Fake-Datenbank (kein MySQL nötig)
npm run format   # Code automatisch formatieren
```

## CI und GitHub-Einstellungen

Die CI (`.github/workflows/check.yml`) führt `.claude/scripts/check.sh` (Lint, Typecheck, Tests, Build) bei jedem Pull Request und bei Pushes auf `main` und `rewrite/nextjs` aus. Dependabot (`.github/dependabot.yml`) prüft npm und GitHub Actions wöchentlich.

### Manuelle Einstellungen (einmalig, Repo-Owner)

1. Settings > Branches: Branch-Protection-Regel für `main` anlegen. Pull Request verlangen, den Status-Check `check` (Workflow CI) als Pflicht setzen und "Require branches to be up to date" aktivieren.
2. Settings > Code security: "Secret scanning" und "Push protection" aktivieren.
3. Dependabot alerts aktivieren.

## API-Endpunkte (Next.js)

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

`POST /api/ingest` speichert einen Messwert und ist der einzige Schreibweg für Messwerte. Der Schlüssel steht als `INGEST_API_KEY` (mindestens 16 Zeichen) in der `.env`; ohne Schlüssel ist die Route deaktiviert.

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
- `/dashboard`, `/live`, `/alerts`, `/orders` und `/admin` leiten ohne Anmeldung auf `/login` um.
- `/admin` und `/api/admin/*` sind nur für die Rolle `admin` erreichbar (sonst `403`).
- Login: höchstens 5 Versuche pro 15 Minuten je Benutzername (unabhängig von der IP, Groß-/Kleinschreibung egal) und zusätzlich je IP und Benutzername.
- `X-Forwarded-For` wird nur beachtet, wenn `TRUST_PROXY=true` gesetzt ist (nur hinter einem vertrauenswürdigen Reverse Proxy); sonst zählen alle Anfragen als eine IP.
- Sicherheits-Header: CSP mit Nonce, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`.

## Legacy-API-Endpunkte (Express, bis #23)

| Endpunkt                               | Beschreibung                                                                                           |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `/api/raeume`                          | Alle Räume mit Sensor-Anzahl                                                                           |
| `/api/sensoren`                        | Alle Sensoren mit Raumnamen                                                                            |
| `/api/messwerte/aktuell`               | Neuester Messwert pro Raum/Sensor (Räume ohne Daten inklusive)                                         |
| `/api/messwerte/live?minuten=&raumId=` | **Rohe** Messwerte (keine Mittelung) für ein kurzes Fenster – ein Punkt je Messung, für die Live-Seite |
| `/api/messwerte?raumId=&stunden=`      | Verlauf (serverseitig gemittelt), nach Raum & Zeitraum                                                 |
| `/api/statistik?raumId=&stunden=`      | Min / Max / Durchschnitt                                                                               |
| `/api/status`                          | Prüft die Datenbank-Verbindung                                                                         |

## Hinweise

- Die Diagramme nutzen einen **eigenen, leichtgewichtigen SVG-Renderer**
  (`js/minichart.js`) – **keine externe Chart-Bibliothek/kein CDN nötig**,
  das Dashboard funktioniert also auch ohne Internet.
- **Live-Überwachung** (`live.html`): aktualisiert alle 5 Sekunden, zeigt große
  Kacheln mit dem aktuellen Wert je Raum und ein Diagramm, in dem **jeder
  einzelne Messwert als Punkt** erscheint (rohe Daten, keine Mittelung).
  Das Dashboard bleibt für längere Zeiträume (bis 30 Tage, geglättet) zuständig.
- Läuft der SmartHomeServer (C#) parallel und schreibt echte Sensordaten in
  `SmartHomeDB2`, erscheinen diese automatisch im Dashboard
  (Aktualisierung alle 30 Sekunden).
- Der Warenkorb im WebShop ist eine Demo (localStorage) – eine echte
  Bestellabwicklung ist laut Projektbeschreibung optional.
