import "server-only";
import { openDb, type DB } from "./open";
import * as schema from "./schema";

const g = globalThis as unknown as { __nutriDb?: DB };
export const db: DB = g.__nutriDb ?? (g.__nutriDb = openDb());
export { schema };
export type { DB };
