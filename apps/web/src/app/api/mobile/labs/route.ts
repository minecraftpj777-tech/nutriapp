import { asc, eq } from "drizzle-orm";
import { labFlag, labMarker, labRangeText } from "@nutriapp/core";
import { db, schema } from "@/db";
import { json, options, withClient } from "@/lib/api";

export const OPTIONS = options;

/** Resultados de analíticas del cliente agrupados por parámetro, del más reciente al más antiguo. */
export const GET = withClient((_req, { patient }) => {
  const rows = db
    .select()
    .from(schema.labResults)
    .where(eq(schema.labResults.patientId, patient.id))
    .orderBy(asc(schema.labResults.date), asc(schema.labResults.id))
    .all();
  const byMarker = new Map<string, typeof rows>();
  for (const r of rows) byMarker.set(r.marker, [...(byMarker.get(r.marker) ?? []), r]);
  const labs = [...byMarker.entries()].flatMap(([id, list]) => {
    const m = labMarker(id);
    if (!m) return [];
    const last = list.at(-1)!;
    return [
      {
        id,
        label: m.label,
        unit: m.unit,
        range: labRangeText(m),
        last: { date: last.date, value: last.value, flag: labFlag(m, last.value) },
        history: list.map((r) => ({ date: r.date, value: r.value })),
      },
    ];
  });
  return json({ labs });
});
