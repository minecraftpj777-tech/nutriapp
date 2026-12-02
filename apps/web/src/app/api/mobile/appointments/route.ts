import { and, asc, eq, gte } from "drizzle-orm";
import { db, schema } from "@/db";
import { json, options, withClient } from "@/lib/api";

export const OPTIONS = options;

export const GET = withClient((_req, { patient }) => {
  const from = new Date(new Date().setHours(0, 0, 0, 0)).toISOString();
  const rows = db
    .select({
      id: schema.appointments.id,
      startsAt: schema.appointments.startsAt,
      durationMin: schema.appointments.durationMin,
      kind: schema.appointments.kind,
      status: schema.appointments.status,
      videoUrl: schema.appointments.videoUrl,
    })
    .from(schema.appointments)
    .where(and(eq(schema.appointments.patientId, patient.id), gte(schema.appointments.startsAt, from)))
    .orderBy(asc(schema.appointments.startsAt))
    .all();
  return json({ appointments: rows.filter((r) => r.status !== "cancelada") });
});
