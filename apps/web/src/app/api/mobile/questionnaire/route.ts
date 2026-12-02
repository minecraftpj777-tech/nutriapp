import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { error, json, options, readJson, withClient } from "@/lib/api";
import { CONSENT_TEXT, QUESTIONS } from "@/lib/questionnaire";

export const OPTIONS = options;

export const GET = withClient((_req, { patient }) => {
  const q = db.select().from(schema.questionnaires).where(eq(schema.questionnaires.patientId, patient.id)).get();
  return json({ questions: QUESTIONS, consentText: CONSENT_TEXT, answers: q?.answers ?? null });
});

/** Envía el cuestionario inicial; exige aceptar el consentimiento RGPD. */
export const POST = withClient(async (req, { patient }) => {
  const b = await readJson(req);
  if (b?.consent !== true) return error("Debes aceptar el consentimiento de tratamiento de datos");
  const raw = (b?.answers ?? {}) as Record<string, unknown>;
  const answers: Record<string, string> = {};
  for (const q of QUESTIONS) {
    const v = raw[q.id];
    answers[q.id] = typeof v === "string" ? v.trim().slice(0, 2000) : "";
  }
  const now = new Date().toISOString();
  db.insert(schema.questionnaires)
    .values({ patientId: patient.id, answers, consentAt: now, submittedAt: now })
    .onConflictDoUpdate({ target: schema.questionnaires.patientId, set: { answers, submittedAt: now } })
    .run();
  return json({ ok: true }, 201);
});
