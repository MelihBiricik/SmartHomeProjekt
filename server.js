// ============================================================
//  ITSol SmartHome – Webserver
//  Verbindet sich mit der lokalen MySQL-Datenbank "SmartHomeDB2"
//  und stellt die Messdaten als JSON-API fuer das Dashboard bereit.
// ============================================================
require("dotenv").config();
const mysql = require("mysql2/promise");
const { erstelleApp } = require("./app");

const PORT = process.env.PORT || 3000;

// ---------- Datenbank-Verbindung (Pool) ----------
const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "SmartHomeDB2",
  waitForConnections: true,
  connectionLimit: 10,
  // Zeitzone wie beim Seeden (lokale Zeit des Servers) → konsistente Anzeige
  timezone: "local",
});

const app = erstelleApp(pool);

// ---------- Start ----------
app.listen(PORT, () => {
  console.log("============================================");
  console.log(`  ITSol SmartHome laeuft auf http://localhost:${PORT}`);
  console.log("  Datenbank: " + (process.env.DB_NAME || "SmartHomeDB2"));
  console.log("============================================");
});
