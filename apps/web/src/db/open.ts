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
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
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

