import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

const file = fileURLToPath(new URL("../.data/airlane.sqlite", import.meta.url));
if (process.env.NODE_ENV === "production" || process.env.VERCEL || process.env.AIRLANE_DATABASE_URL || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.AIRLANE_SQLITE_PATH) {
  throw new Error("Sample bookings require the default local development database.");
}
if (!existsSync(file)) throw new Error("Open the local staff portal first to initialise the database.");

const crews = [
  { name: "Vikram Bhat", model: "Toyota Etios", category: "Sedan", fare: 1100 },
  { name: "Naveen Shetty", model: "Toyota Innova Crysta", category: "SUV", fare: 1600 },
  { name: "Arun Dev", model: "Maruti Suzuki Swift", category: "Hatchback", fare: 800 },
  { name: "Kiran Naik", model: "Force Traveller", category: "Tempo Traveller", fare: 3200 },
];
const travellers = [
  ["Ananya Rao", "HSR Layout"], ["Rohan Mehta", "Indiranagar"], ["Tara Iyer", "Whitefield"],
  ["Nikhil Sen", "Koramangala"], ["Diya Menon", "Jayanagar"], ["Kabir Das", "Electronic City"],
  ["Meera Shah", "Hebbal"], ["Arjun Nair", "JP Nagar"], ["Leela Roy", "Malleshwaram"],
  ["Sameer Joshi", "Yelahanka"], ["Asha Pai", "Domlur"], ["Ishaan Sethi", "Banashankari"],
  ["Pallavi Jain", "Bellandur"], ["Rahul Verma", "MG Road"], ["Anika Lal", "Sadashivanagar"],
  ["Dev Sinha", "Frazer Town"], ["Sana Ali", "Richmond Town"], ["Rishi Kale", "RT Nagar"],
  ["Neha Anand", "Basavanagudi"], ["Aditya Kulkarni", "Rajajinagar"],
];
const states = ["Assigned", "In progress", "Completed", "Cancelled", "Confirmed"];
const minute = 60_000;
const day = 1440 * minute;
const istOffset = 330 * minute;
const now = Math.floor(Date.now() / minute) * minute;
const iso = ms => new Date(ms).toISOString();
const midnight = Date.parse(iso(now + istOffset).slice(0, 10) + "T00:00:00+05:30");
const seedActor = "local-booking-fixtures";
// 202-555-0100 through 0199 are fictional contacts.
const phone = index => "+120255501" + String(index).padStart(2, "0");

function travelStart(state, group) {
  switch (state) {
    case "In progress": return Math.max(midnight, now - (8 + group * 5) * minute);
    case "Completed": return Math.max(midnight, now - (180 + group * 25) * minute);
    case "Cancelled": return now + (60 + group * 15) * minute;
    case "Assigned": return midnight + day + (7 * 60 + group * 45) * minute;
    case "Confirmed": return midnight + day + (11 * 60 + group * 30) * minute;
  }
}

const db = new DatabaseSync(file);
try {
  db.exec("PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; BEGIN IMMEDIATE");
  db.prepare(`INSERT INTO staff_profiles(id,email,name,role,status,password_hash)
    VALUES(?, 'fixtures@example.test', 'Sample data', 'Operations', 'Inactive', '') ON CONFLICT(id) DO NOTHING`).run(seedActor);

  const fleet = crews.map((crew, index) => {
    const driverId = "DEMO-DRIVER-" + (index + 1);
    const vehicleId = "DEMO-CAR-" + (index + 1);
    const registration = "KA 03 DM " + (4101 + index);
    const driverPhone = phone(80 + index);
    const expiry = iso(now + 730 * day).slice(0, 10);
    db.prepare(`INSERT INTO vehicles(id,registration,model,category,status,insurance_expiry,permit_expiry,notes)
      VALUES(?,?,?,?,'Active',?,?,'Local sample vehicle') ON CONFLICT(id) DO NOTHING`)
      .run(vehicleId, registration, crew.model, crew.category, expiry, expiry);
    db.prepare(`INSERT INTO drivers(id,name,phone,whatsapp,licence,licence_expiry,shift_start,shift_end,vehicle_id,status,notes)
      VALUES(?,?,?,?,?,?,'00:00','00:00',?,'Active','Local sample driver') ON CONFLICT(id) DO NOTHING`)
      .run(driverId, crew.name, driverPhone, driverPhone, "DEMO-DL-" + (index + 1), expiry, vehicleId);
    return { ...crew, driverId, vehicleId, registration, phone: driverPhone };
  });

  const insertBooking = db.prepare(`INSERT INTO bookings(
    id,idempotency_key,trip_type,airport,pickup,drop_location,date,time,name,phone,email,passenger_id,
    vehicle,fare,status,created_at,revision,trip_started_at,driver_name,driver_phone,vehicle_registration,vehicle_details)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const insertEvent = db.prepare(`INSERT INTO booking_events(id,booking_id,kind,actor,reason,revision,created_at)
    VALUES(?,?,?,?,'Local sample booking',?,?)`);
  const insertAssignment = db.prepare(`INSERT INTO booking_assignments(id,booking_id,driver_id,vehicle_id,
    start_at,end_at,assigned_by,assigned_at,released_at,release_reason,snapshot) VALUES(?,?,?,?,?,?,?,?,?,?,?)`);
  let inserted = 0;
  for (const [index, [name, location]] of travellers.entries()) {
    const id = "ALN-DEMO-" + (101 + index);
    if (db.prepare("SELECT id FROM bookings WHERE id=?").get(id)) continue;
    const group = Math.floor(index / states.length);
    const crew = fleet[group];
    const state = states[index % states.length];
    const start = travelStart(state, group);
    const assigned = ["Assigned", "Completed", "In progress"].includes(state);
    const started = state === "Completed" || state === "In progress";
    const created = Math.min(now, start) - day;
    const assignedAt = created + 30 * minute;
    const completedAt = Math.min(now, start + 70 * minute);
    const events = [["confirmation", created]];
    if (assigned) events.push(["assignment", assignedAt]);
    if (started) events.push(["trip.started", start]);
    if (state === "Completed") events.push(["completion", completedAt]);
    if (state === "Cancelled") events.push(["cancellation", created + 90 * minute]);

    const passenger = "DEMO-PAX-" + (101 + index);
    const email = name.toLowerCase().replaceAll(" ", ".") + "@example.test";
    db.prepare(`INSERT INTO passengers(id,name,phone,email) VALUES(?,?,?,?) ON CONFLICT(id) DO NOTHING`)
      .run(passenger, name, phone(index), email);
    const terminal = index % 4 < 2 ? 2 : 1;
    const airport = "Terminal " + terminal + " (T" + terminal + ") · Kempegowda International Airport (BLR)";
    const pickup = index % 2 === 0;
    const service = iso(start + istOffset);
    insertBooking.run(id, randomUUID(), pickup ? "Airport Pickup" : "Airport Drop", airport,
      pickup ? airport : location, pickup ? location : airport, service.slice(0, 10), service.slice(11, 16),
      name, phone(index), email, passenger, crew.category, crew.fare, state === "In progress" ? "Assigned" : state,
      iso(created), events.length, started ? iso(start) : null, assigned ? crew.name : null,
      assigned ? crew.phone : null, assigned ? crew.registration : null, assigned ? crew.model : null);
    if (assigned) {
      const snapshot = { name: crew.name, phone: crew.phone, whatsapp: crew.phone, registration: crew.registration, model: crew.model };
      insertAssignment.run(randomUUID(), id, crew.driverId, crew.vehicleId, iso(start), iso(start + 90 * minute),
        seedActor, iso(assignedAt), state === "Completed" ? iso(completedAt) : null,
        state === "Completed" ? "complete" : null, JSON.stringify(snapshot));
    }
    for (const [revision, [kind, stamp]] of events.entries()) {
      insertEvent.run(randomUUID(), id, kind, kind === "confirmation" ? passenger : seedActor, revision + 1, iso(stamp));
    }
    inserted++;
  }
  db.exec("COMMIT");
  console.log("Added " + inserted + " local sample bookings.");
} catch (error) {
  if (db.isTransaction) db.exec("ROLLBACK");
  throw error;
} finally {
  db.close();
}
