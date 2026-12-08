import { describe, it, expect } from "vitest";
import { toCsv, formatCsvTimestamp, type CsvHeaders, type CsvRow } from "./csv";

const BOM = "﻿";
const DE_HEADERS: CsvHeaders = {
  time: "Zeit",
  room: "Raum",
  sensor: "Sensor",
  temperature: "Temperatur",
  humidity: "Feuchte",
  pressure: "Druck",
};
const EN_HEADERS: CsvHeaders = {
  time: "Time",
  room: "Room",
  sensor: "Sensor",
  temperature: "Temperature",
  humidity: "Humidity",
  pressure: "Pressure",
};
const DE_HEAD = "Zeit;Raum;Sensor;Temperatur;Feuchte;Druck\r\n";
const EN_HEAD = "Time,Room,Sensor,Temperature,Humidity,Pressure\r\n";
const TS = Date.UTC(2026, 0, 15, 11, 5, 9);
const TIME = "2026-01-15 12:05:09";

function row(over: Partial<CsvRow> = {}): CsvRow {
  return {
    ts: TS,
    roomName: "Kitchen",
    sensorName: "S1",
    temperature: -5.2,
    humidity: 41.6,
    pressure: 1013.4,
    ...over,
  };
}

const de = (rows: CsvRow[]) => toCsv(rows, { locale: "de", headers: DE_HEADERS });
const en = (rows: CsvRow[]) => toCsv(rows, { locale: "en", headers: EN_HEADERS });
const deLine = (line: string) => `${BOM}${DE_HEAD}${line}\r\n`;
const enLine = (line: string) => `${BOM}${EN_HEAD}${line}\r\n`;

describe("formatCsvTimestamp", () => {
  it("uses Europe/Berlin in winter and summer", () => {
    expect(formatCsvTimestamp(TS)).toBe(TIME);
    expect(formatCsvTimestamp(Date.UTC(2026, 6, 15, 11, 5, 9))).toBe("2026-07-15 13:05:09");
  });
});

describe("toCsv separators and numbers", () => {
  it("de: semicolon and decimal comma, negative number stays a number", () => {
    expect(de([row()])).toBe(deLine(`${TIME};Kitchen;S1;-5,2;42;1013`));
  });

  it("en: comma and decimal dot", () => {
    expect(en([row()])).toBe(enLine(`${TIME},Kitchen,S1,-5.2,42,1013`));
  });

  it("null values and null room become empty cells", () => {
    const csv = de([row({ roomName: null, temperature: null, humidity: null, pressure: null })]);
    expect(csv).toBe(deLine(`${TIME};;S1;;;`));
  });

  it("only BOM and header for no rows", () => {
    expect(de([])).toBe(`${BOM}${DE_HEAD}`);
  });
});

describe("toCsv injection guard", () => {
  it.each(["=SUM(A1)", "-room", "@x", "+x", "\tx", "\rx"])("prefixes %j", (name) => {
    const csv = en([row({ roomName: name, sensorName: name })]);
    expect(csv).toContain(`'${name}`);
  });

  it("prefixes room and sensor names exactly", () => {
    expect(en([row({ roomName: "=SUM(A1)", sensorName: "-room" })])).toBe(
      enLine(`${TIME},'=SUM(A1),'-room,-5.2,42,1013`),
    );
  });
});

describe("toCsv quoting", () => {
  it("quotes cells with the locale separator only", () => {
    expect(de([row({ sensorName: "a;b" })])).toContain(`;"a;b";`);
    expect(en([row({ sensorName: "a;b" })])).toContain(",a;b,");
    expect(en([row({ sensorName: "a,b" })])).toContain(',"a,b",');
    expect(de([row({ sensorName: "a,b" })])).toContain(";a,b;");
  });

  it("doubles inner quotes and quotes line breaks", () => {
    expect(en([row({ sensorName: 'say "hi"' })])).toContain(',"say ""hi""",');
    expect(en([row({ sensorName: "a\nb" })])).toContain(',"a\nb",');
  });

  it("combines guard and quoting", () => {
    expect(de([row({ sensorName: "=a;b" })])).toContain(`;"'=a;b";`);
  });
});
