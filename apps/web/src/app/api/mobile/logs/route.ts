import { and, asc, eq } from "drizzle-orm";
import { MEAL_TYPES } from "@nutriapp/core";
import { db, schema } from "@/db";
import { error, isDate, json, options, readJson, withClient } from "@/lib/api";
import { todayISO } from "@/lib/utils";

export const OPTIONS = options;

export const GET = withClient((req, { patient }) => {
  const date = new URL(req.url).searchParams.get("date") ?? todayISO();
  if (!isDate(date)) return error("Fecha no válida");
  const logs = db
    .select()
    .from(schema.clientLogs)
    .where(and(eq(schema.clientLogs.patientId, patient.id), eq(schema.clientLogs.date, date)))
    .orderBy(asc(schema.clientLogs.id))
    .all();
  return json({ date, logs });
});

/** Diario del cliente: vasos de agua (ml), comidas (texto) y hábitos (texto). */
export const POST = withClient(async (req, { patient }) => {
  const b = await readJson(req);
  const kind = b?.kind;
  const date = b?.date === undefined ? todayISO() : b.date;
  if (!isDate(date)) return error("Fecha no válida");
  if (kind === "agua") {
    const value = Number(b?.value);
    if (!(value > 0 && value <= 3000)) return error("Cantidad de agua no válida");
    const log = db.insert(schema.clientLogs).values({ patientId: patient.id, date, kind, value }).returning().get();
    return json({ log }, 201);
  }
  if (kind === "comida" || kind === "habito") {
    const note = typeof b?.note === "string" ? b.note.trim() : "";
    if (!note || note.length > 1000) return error("Escribe una descripción (máximo 1000 caracteres)");
    const mealType = kind === "comida" && MEAL_TYPES.some((m) => m.id === b?.mealType) ? String(b?.mealType) : null;
    const log = db
      .insert(schema.clientLogs)
      .values({ patientId: patient.id, date, kind, note, mealType })
      .returning()
      .get();
    return json({ log }, 201);
  }
  return error("Tipo de registro no válido");
});
