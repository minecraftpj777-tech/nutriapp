import "server-only";
import { openDb, type DB } from "./open";
import * as schema from "./schema";

const g = globalThis as unknown as { __nutriDb?: DB };

function getDb(): DB {
  return g.__nutriDb ?? (g.__nutriDb = openDb());
}

/**
 * La base de datos se abre en el primer uso (no al importar el módulo), para que
 * `next build` no la toque y no haya migraciones en paralelo entre procesos de compilación.
 */
export const db: DB = new Proxy({} as DB, {
  get(_target, prop) {
    const real = getDb();
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

export { schema };
export type { DB };
