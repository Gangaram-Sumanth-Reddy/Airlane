import postgres from "postgres";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { localDb } from "../database";
import { samplePassengerReviews } from "./sample-reviews";

export type Cell = string | number | null;
export type Row = Record<string, Cell>;
export type Tx = {
  rows: (sql: string, args?: Cell[]) => Promise<Row[]>;
  lock: string;
};
export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function requireValue<T>(
  value: T,
  message: string,
  status = 400,
): asserts value is NonNullable<T> {
  if (!value) throw new Problem(status, message);
}
let pool: ReturnType<typeof postgres> | undefined;
const localQueue = globalThis as typeof globalThis & {
  airlaneSqliteTurn?: Promise<void>;
};
export const now = () => new Date().toISOString();
export async function transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
  const url = process.env.AIRLANE_DATABASE_URL;
  if (url) {
    pool ??= postgres(url, {
      prepare: false,
      max: 4,
      idle_timeout: 20,
      connect_timeout: 8,
      ssl: process.env.NODE_ENV === "production" ? "verify-full" : undefined,
      types: {
        dateText: {
          to: 25,
          from: [1082, 1083, 1184],
          serialize: String,
          parse: String,
        },
      },
    });
    const result = await pool.begin(async (db) =>
      work({
        lock: " FOR UPDATE",
        rows: async (sql, args = []) => {
          let i = 0;
          return Array.from(
            await db.unsafe(
              sql.replace(/\?/g, () => "$" + ++i),
              args,
            ),
          ) as Row[];
        },
      }),
    );
    return result as T;
  }
  if (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VERCEL)
    throw new Problem(503, "Configure the operations database connection.");
  const prior = localQueue.airlaneSqliteTurn;
  let release!: () => void;
  localQueue.airlaneSqliteTurn = new Promise((resolve) => {
    release = resolve;
  });
  await prior;
  try {
    const db = localDb();
    try {
      db.exec("PRAGMA busy_timeout=5000; BEGIN IMMEDIATE");
      db.exec(
        "CREATE TABLE IF NOT EXISTS platform_migrations(id text PRIMARY KEY)",
      );
      const photoMigration = "sqlite-testimonial-photo-v1";
      if (
        !db
          .prepare("SELECT id FROM platform_migrations WHERE id=?")
          .get(photoMigration)
      ) {
        const columns = db.prepare("PRAGMA table_info(testimonials)").all();
        if (!columns.some((column) => column.name === "photo_webp")) {
          db.exec("ALTER TABLE testimonials ADD COLUMN photo_webp BLOB");
        }
        db.prepare("INSERT INTO platform_migrations(id) VALUES (?)").run(
          photoMigration,
        );
      }
      const migrations = [
        ["operations-v1", "202611230001_operations.sql"],
        ["operations-v2", "202611230002_operations_indexes.sql"],
        ["service-management-v1", "202611240001_service_management.sql"],
        ["fare-fleet-history-v1", "202611240002_fare_and_fleet_history.sql"],
        ["email-configuration-v1", "202611240003_email_configuration.sql"],
        ["admin-workflows-v1","202611240004_admin_workflows.sql"],
        ["directory-records-v1","202611240005_directory_records.sql"],
        ["pricing-content-v1","202611240006_pricing_content.sql"],
        ["case-attachments-v1","202611240007_case_attachments.sql"],
        ["directory-history-v1","202611240008_directory_history.sql"],
        ["service-checks-v1","202611240009_service_checks.sql"],
        ["maintenance-documents-v1","202611240010_maintenance_documents.sql"],
      ];
      for (const [id, file] of migrations) {
        if (db.prepare("SELECT id FROM platform_migrations WHERE id=?").get(id))
          continue;
        const migration = readFileSync(
          join(process.cwd(), "supabase/migrations", file),
          "utf8",
        );
        db.exec(
          migration
            .split("-- SHARED SCHEMA\n")[1]
            .split("-- END SHARED SCHEMA")[0],
        );
        db.prepare("INSERT INTO platform_migrations VALUES (?)").run(id);
      }
      if (process.env.NODE_ENV === "development") {
        const demoReviewsMigration = "development-homepage-review-samples-v1";
        if (
          !db
            .prepare("SELECT id FROM platform_migrations WHERE id=?")
            .get(demoReviewsMigration)
        ) {
          const hasPublished = db
            .prepare(
              "SELECT id FROM testimonials WHERE moderation='Approved' AND allow_publication=1 LIMIT 1",
            )
            .get();
          if (!hasPublished) {
            const insert = db.prepare(
              "INSERT OR IGNORE INTO testimonials(id,first_name,rating,story,allow_publication,moderation,featured,display_order,created_at) VALUES(?,?,?,?,1,'Approved',0,?,?)",
            );
            samplePassengerReviews.forEach((review, index) =>
              insert.run(
                review.id,
                review.name,
                review.rating,
                review.quote,
                index,
                now(),
              ),
            );
          }
          db.prepare("INSERT INTO platform_migrations(id) VALUES (?)").run(
            demoReviewsMigration,
          );
        }
      }
      const result = await work({
        lock: "",
        rows: async (sql, args = []) =>
          db
            .prepare(sql)
            .all(...args)
            .map((row) => ({ ...row })) as Row[],
      });
      db.exec("COMMIT");
      return result;
    } catch (error) {
      if (db.isTransaction) db.exec("ROLLBACK");
      throw error;
    } finally {
      db.close();
    }
  } finally {
    release();
  }
}
export async function audit(
  tx: Tx,
  actor: string,
  action: string,
  target: string,
  reason = "",
) {
  const id = crypto.randomUUID();
  await tx.rows("INSERT INTO audit_events VALUES (?,?,?,?,?,?)", [
    id,
    actor,
    action,
    target,
    reason,
    now(),
  ]);
  return id;
}
export async function limitRequests(
  key: string,
  limit: number,
  minutes: number,
) {
  const stamp = now(),
    expires = new Date(Date.now() + 60000 * minutes).toISOString();
  const allowed = await transaction(async (tx) => {
    await tx.rows("DELETE FROM request_limits WHERE expires_at<=?", [stamp]);
    const [row] = await tx.rows(
      "INSERT INTO request_limits VALUES (?,1,?) ON CONFLICT(id) DO UPDATE SET count=request_limits.count+1 RETURNING count",
      [key, expires],
    );
    return Number(row.count) <= limit;
  });
  requireValue(allowed, "Please wait before trying again.", 429);
}
