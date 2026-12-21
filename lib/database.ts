import { mkdirSync, chmodSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";

export function openLocalDatabase() {
  if (process.env.VERCEL || (process.env.NODE_ENV === "production" && !process.env.AIRLANE_SQLITE_PATH))
    throw new Error("Configure a database connection for production storage.");
  const file = process.env.AIRLANE_SQLITE_PATH || join(process.cwd(), ".data", "airlane.sqlite");
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file);
  try { chmodSync(file, 0o600); } catch { /* file permissions are not available on every host */ }
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  return db;
}

export function localDb() {
  const db = openLocalDatabase();
  db.exec(`CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      idempotency_key TEXT NOT NULL UNIQUE,
      trip_type TEXT NOT NULL,
      airport TEXT NOT NULL,
      pickup TEXT NOT NULL,
      drop_location TEXT NOT NULL,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      flight TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      vehicle TEXT NOT NULL,
      fare INTEGER NOT NULL CHECK (fare >= 0),
      status TEXT NOT NULL DEFAULT 'Confirmed' CHECK (status IN ('Confirmed','Assigned','Completed','Cancelled')),
      created_at TEXT NOT NULL,
      driver_name TEXT,
      driver_phone TEXT,
      vehicle_registration TEXT,
      vehicle_details TEXT
    );
    CREATE TABLE IF NOT EXISTS testimonials (id TEXT PRIMARY KEY, first_name TEXT NOT NULL, rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5), story TEXT NOT NULL, allow_publication INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, photo_webp BLOB);
    CREATE TABLE IF NOT EXISTS notification_attempts (id INTEGER PRIMARY KEY AUTOINCREMENT, booking_id TEXT NOT NULL, channel TEXT NOT NULL, status TEXT NOT NULL, attempt INTEGER NOT NULL, error TEXT, created_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS notification_attempts_booking_idx ON notification_attempts(booking_id,created_at);
    CREATE INDEX IF NOT EXISTS bookings_date_status ON bookings(date, status);`);
  return db;
}

