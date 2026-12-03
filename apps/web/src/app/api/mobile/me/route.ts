import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { json, options, withClient } from "@/lib/api";
import { lastWeight, patientEnergy } from "@/lib/profile";

export const OPTIONS = options;

export const GET = withClient((_req, { user, patient }) => {
  const nutritionist = db.select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, patient.nutritionistId)).get();
  const q = db.select({ id: schema.questionnaires.id }).from(schema.questionnaires).where(eq(schema.questionnaires.patientId, patient.id)).get();
  return json({
    name: user.name,
    email: user.email,
    nutritionist: nutritionist?.name ?? null,
    heightCm: patient.heightCm,
    goal: patient.goal,
    questionnaireDone: Boolean(q),
    // Calorías del día calculadas con sus datos (null si falta alguno)
    energy: patientEnergy(patient, lastWeight(patient.id)),
  });
});
