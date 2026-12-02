import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { error, isDate, json, options, readJson, withClient } from "@/lib/api";
import { todayISO } from "@/lib/utils";

export const OPTIONS = options;

export const GET = withClient((_req, { patient }) => {
  const rows = db
    .select({
      id: schema.measurements.id,
      date: schema.measurements.date,
      weightKg: schema.measurements.weightKg,
      bodyFatPct: schema.measurements.bodyFatPct,
      waistCm: schema.measurements.waistCm,
      source: schema.measurements.source,
    })
    .from(schema.measurements)
    .where(eq(schema.measurements.patientId, patient.id))
    .orderBy(asc(schema.measurements.date), asc(schema.measurements.id))
    .all();
  return json({ measurements: rows });
});

/** El cliente registra su peso desde casa. */
export const POST = withClient(async (req, { patient }) => {
  const b = await readJson(req);
  const weightKg = Number(b?.weightKg);
  const date = b?.date === undefined ? todayISO() : b.date;
  if (!isDate(date)) return error("Fecha no válida");
  if (!(weightKg > 20 && weightKg < 400)) return error("Peso no válido");
  const m = db
    .insert(schema.measurements)
    .values({ patientId: patient.id, date, weightKg, source: "paciente" })
    .returning()
    .get();
  return json({ measurement: m }, 201);
});
