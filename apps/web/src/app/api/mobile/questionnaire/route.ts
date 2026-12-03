import { eq } from "drizzle-orm";
import { DIET_RESTRICTIONS, GOALS, generatePlan, profileEnergy, validateProfile } from "@nutriapp/core";
import { db, schema } from "@/db";
import { error, json, options, readJson, withClient } from "@/lib/api";
import { foodPool, goalId, lastWeight } from "@/lib/profile";
import { CONSENT_TEXT, QUESTIONS } from "@/lib/questionnaire";
import { todayISO } from "@/lib/utils";

export const OPTIONS = options;

// Preguntas de texto libre que la app ya pregunta con opciones (se guardan igualmente en las respuestas).
const STRUCTURED = new Set(["alergias", "dieta"]);

export const GET = withClient((_req, { patient }) => {
  const q = db.select().from(schema.questionnaires).where(eq(schema.questionnaires.patientId, patient.id)).get();
  const [y, m, d] = patient.birthDate?.split("-") ?? [];
  return json({
    questions: QUESTIONS.filter((x) => !STRUCTURED.has(x.id)),
    consentText: CONSENT_TEXT,
    answers: q?.answers ?? null,
    // Lo que ya sabe el nutricionista, para que el cliente solo tenga que revisarlo
    profile: {
      sex: patient.sex,
      birthDate: y ? `${d}/${m}/${y}` : "",
      heightCm: patient.heightCm,
      weightKg: lastWeight(patient.id),
      activityLevel: patient.activityLevel,
      goal: goalId(patient.goal),
      allergies: patient.allergies ?? "",
    },
  });
});

/**
 * Envía el cuestionario inicial con los datos básicos del cliente; exige aceptar el consentimiento RGPD.
 * Guarda los datos en su ficha, registra su peso y, si todavía no tiene ningún plan, le prepara uno
 * inicial con sus calorías para que pueda empezar (el nutricionista lo revisa y ajusta en el panel).
 */
export const POST = withClient(async (req, { patient }) => {
  const b = await readJson(req);
  if (b?.consent !== true) return error("Debes aceptar el consentimiento de tratamiento de datos");
  const checked = validateProfile(b?.profile);
  if ("error" in checked) return error(checked.error);
  const p = checked.profile;

  const raw = (b?.answers ?? {}) as Record<string, unknown>;
  const answers: Record<string, string> = {};
  for (const q of QUESTIONS) {
    const v = raw[q.id];
    answers[q.id] = typeof v === "string" ? v.trim().slice(0, 2000) : "";
  }
  answers.alergias = p.allergies || "Ninguna";
  answers.dieta = p.restrictions.length ? p.restrictions.map((r) => DIET_RESTRICTIONS[r].label).join(", ") : "Sin restricciones";

  const energy = profileEnergy(p);
  const hasPlan = db.select({ id: schema.mealPlans.id }).from(schema.mealPlans).where(eq(schema.mealPlans.patientId, patient.id)).get();
  const items = hasPlan ? [] : generatePlan(energy.targetKcal, foodPool(patient.nutritionistId), { restrictions: p.restrictions });

  const now = new Date().toISOString();
  db.transaction((tx) => {
    tx.update(schema.patients)
      .set({
        sex: p.sex,
        birthDate: p.birthDate,
        heightCm: p.heightCm,
        activityLevel: p.activityLevel,
        goal: GOALS[p.goal].label,
        ...(p.allergies ? { allergies: p.allergies } : {}),
      })
      .where(eq(schema.patients.id, patient.id))
      .run();
    tx.insert(schema.measurements).values({ patientId: patient.id, date: todayISO(), weightKg: p.weightKg, source: "paciente" }).run();
    tx.insert(schema.questionnaires)
      .values({ patientId: patient.id, answers, consentAt: now, submittedAt: now })
      .onConflictDoUpdate({ target: schema.questionnaires.patientId, set: { answers, submittedAt: now } })
      .run();
    if (items.length > 0) {
      const plan = tx
        .insert(schema.mealPlans)
        .values({
          patientId: patient.id,
          title: "Plan inicial",
          targetKcal: energy.targetKcal,
          notes: "Calculado automáticamente con tus datos. Tu nutricionista lo revisará y ajustará.",
          active: true,
        })
        .returning()
        .get();
      tx.insert(schema.mealPlanItems)
        .values(items.map((i) => ({ planId: plan.id, mealType: i.mealType, foodId: i.foodId, grams: i.grams })))
        .run();
    }
  });
  return json({ ok: true, energy, planCreated: items.length > 0 }, 201);
});
