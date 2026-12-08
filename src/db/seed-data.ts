export const SEED_ROOMS: string[] = ["Bad", "Küche", "Kinderzimmer", "Wohnzimmer", "Schlafzimmer"];

export const SEED_SENSORS: { name: string; roomName: string }[] = [
  { name: "Sensor 1", roomName: "Bad" },
  { name: "Sensor 2", roomName: "Küche" },
  { name: "Sensor 3", roomName: "Kinderzimmer" },
];

export type ReadingProfile = { temperature: number; humidity: number; pressure: number };

export const READING_PROFILES: Record<string, ReadingProfile> = {
  Bad: { temperature: 23.5, humidity: 65, pressure: 1013 },
  Küche: { temperature: 22.5, humidity: 50, pressure: 1014 },
  Kinderzimmer: { temperature: 21.0, humidity: 48, pressure: 1012 },
};

export const DEFAULT_PROFILE: ReadingProfile = { temperature: 20, humidity: 50, pressure: 1013 };

export type SeedProduct = {
  slug: string;
  nameDe: string;
  nameEn: string;
  descriptionDe: string;
  descriptionEn: string;
  priceCents: number;
  image: string;
  tagDe: string;
  tagEn: string;
  includesDe: string[];
  includesEn: string[];
};

export const SEED_PRODUCTS: SeedProduct[] = [
  {
    slug: "server",
    image: "server",
    tagDe: "Software · Download",
    tagEn: "Software · Download",
    includesDe: [
      "Server-Software für Windows (Download)",
      "Datenbank-Skript (MySQL)",
      "Ausführliche Installationsanleitung",
      "Kostenlose Updates für 12 Monate",
    ],
    includesEn: [
      "Server software for Windows (download)",
      "Database script (MySQL)",
      "Detailed installation guide",
      "Free updates for 12 months",
    ],
    priceCents: 4999,
    nameDe: "SmartHomeServer",
    nameEn: "SmartHomeServer",
    descriptionDe:
      "Die Server-Applikation empfängt die Daten Ihrer Sensoren per WLAN und speichert sie in einer MySQL-Datenbank. Mit WPF-Oberfläche, Multi-Threading und integrierter MockUp-Funktion zum Testen.",
    descriptionEn:
      "The server application receives your sensors' data over Wi-Fi and stores it in a MySQL database. With a WPF interface, multi-threading and a built-in mock-up mode for testing.",
  },
  {
    slug: "sensor",
    image: "chip",
    tagDe: "Hardware · Bausatz",
    tagEn: "Hardware · Kit",
    includesDe: [
      "Adafruit Feather-Board (ESP8266)",
      "BME280-Sensormodul",
      "USB-Kabel und USB-Netzteil",
      "Aufbau- und Flash-Anleitung",
    ],
    includesEn: [
      "Adafruit Feather board (ESP8266)",
      "BME280 sensor module",
      "USB cable and USB power adapter",
      "Assembly and flashing guide",
    ],
    priceCents: 3490,
    nameDe: "SmartHomeSensor",
    nameEn: "SmartHomeSensor",
    descriptionDe:
      "Der Mess-Bausatz für jeden Raum: erfasst Temperatur (0,1 °C genau), Luftfeuchtigkeit und Luftdruck und funkt die Werte per WLAN an den SmartHome-Server.",
    descriptionEn:
      "The measuring kit for every room: records temperature (accurate to 0.1 °C), humidity and air pressure and sends the values over Wi-Fi to the SmartHome server.",
  },
  {
    slug: "sensor-akku",
    image: "akku",
    tagDe: "Hardware · Bausatz",
    tagEn: "Hardware · Kit",
    includesDe: [
      "Adafruit Feather-Board (ESP8266)",
      "BME280-Sensormodul",
      "LiPo-Akku 2000 mAh + Ladeelektronik",
      "Aufbau- und Flash-Anleitung",
    ],
    includesEn: [
      "Adafruit Feather board (ESP8266)",
      "BME280 sensor module",
      "LiPo battery 2000 mAh + charging electronics",
      "Assembly and flashing guide",
    ],
    priceCents: 4490,
    nameDe: "SmartHomeSensor Akku-Edition",
    nameEn: "SmartHomeSensor Battery Edition",
    descriptionDe:
      "Wie der SmartHomeSensor – aber kabellos: Mit LiPo-Akku für flexible Platzierung auf Balkon, in der Garage oder überall dort, wo keine Steckdose in der Nähe ist.",
    descriptionEn:
      "Like the SmartHomeSensor, but wireless: with a LiPo battery for flexible placement on the balcony, in the garage or anywhere without a nearby power outlet.",
  },
  {
    slug: "web",
    image: "monitor",
    tagDe: "Software · Download",
    tagEn: "Software · Download",
    includesDe: [
      "Web-Applikation (Download)",
      "Live-Diagramme für alle Räume",
      "Alarmierung bei Grenzwerten",
      "Wetterdaten-Historie",
    ],
    includesEn: [
      "Web application (download)",
      "Live charts for all rooms",
      "Alerts when thresholds are exceeded",
      "Weather data history",
    ],
    priceCents: 2999,
    nameDe: "SmartHomeWeb",
    nameEn: "SmartHomeWeb",
    descriptionDe:
      "Das Web-Dashboard für Ihren Browser: Wetterdaten anzeigen, Historie durchsuchen, Alarmierung einrichten und Befehle an Geräte senden – von jedem Gerät im Heimnetz.",
    descriptionEn:
      "The web dashboard for your browser: view weather data, browse the history, set up alerts and send commands to devices, from any device on your home network.",
  },
  {
    slug: "komplett",
    image: "paket",
    tagDe: "Bundle · Sparpreis",
    tagEn: "Bundle · Special price",
    includesDe: [
      "1× SmartHomeServer (Download)",
      "1× SmartHomeWeb (Download)",
      "3× SmartHomeSensor (Bausatz)",
      "Schnellstart-Anleitung",
    ],
    includesEn: [
      "1× SmartHomeServer (download)",
      "1× SmartHomeWeb (download)",
      "3× SmartHomeSensor (kit)",
      "Quick start guide",
    ],
    priceCents: 12900,
    nameDe: "SmartHome Komplett-Set",
    nameEn: "SmartHome Complete Set",
    descriptionDe:
      "Das Rundum-Paket für den Einstieg: Server-Software, Web-Dashboard und drei Sensoren – genug für Wohnzimmer, Küche und Bad. Sie sparen über 20 € gegenüber dem Einzelkauf.",
    descriptionEn:
      "The all-round starter package: server software, web dashboard and three sensors, enough for the living room, kitchen and bathroom. You save over 20 € compared to buying the items separately.",
  },
];
