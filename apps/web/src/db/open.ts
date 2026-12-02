import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { count, isNull } from "drizzle-orm";
import * as schema from "./schema";
import { SEED_FOODS, SEED_SOURCE } from "./foods-seed";

export type DB = BetterSQLite3Database<typeof schema>;

export function openDb(): DB {
  const file = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "nutriapp.db");
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  const db = drizzle(sqlite, { schema });
  const migrationsFolder = path.join(process.cwd(), "drizzle");
  try {
    migrate(db, { migrationsFolder });
  } catch (e) {
    // Si otro proceso aplicó las migraciones a la vez, al reintentar ya constan como aplicadas.
    if (!(e instanceof Error) || !/already exists|duplicate column/i.test(String(e.cause ?? e.message))) throw e;
    migrate(db, { migrationsFolder });
  }
  seedFoods(db);
  return db;
}

function seedFoods(db: DB) {
  const [{ n }] = db.select({ n: count() }).from(schema.foods).where(isNull(schema.foods.nutritionistId)).all();
  if (n > 0) return;
  db.insert(schema.foods)
    .values(
      SEED_FOODS.map(([name, category, kcal, protein, carbs, fat, fiber]) => ({
        name,
        category,
        kcal,
        protein,
        carbs,
        fat,
        fiber,
        source: SEED_SOURCE,
      })),
    )
    .run();
}

