import "server-only";
import { and, desc, eq, isNotNull, isNull, or } from "drizzle-orm";
import {
  ACTIVITY_LEVELS,
  GOALS,
  ageFromBirthDate,
  energyNeeds,
  goalAdjustment,
  type ActivityLevel,
  type EnergyResult,
} from "@nutriapp/core";
import { db, schema } from "@/db";

type Patient = typeof schema.patients.$inferSelect;

export function lastWeight(patientId: number): number | null {
  const m = db
    .select({ weightKg: schema.measurements.weightKg })
    .from(schema.measurements)
    .where(and(eq(schema.measurements.patientId, patientId), isNotNull(schema.measurements.weightKg)))
    .orderBy(desc(schema.measurements.date), desc(schema.measurements.id))
    .get();
  return m?.weightKg ?? null;
}

/** Id del objetivo si el texto guardado coincide con uno de los de la app. */
export function goalId(goal: string | null): string | null {
  if (!goal) return null;
  const found = Object.entries(GOALS).find(([id, g]) => id === goal || g.label.toLowerCase() === goal.trim().toLowerCase());
  return found ? found[0] : null;
}

/** Calorías del día del paciente con sus datos actuales, o null si falta algo. */
export function patientEnergy(p: Patient, weightKg: number | null): (EnergyResult & { goal: string | null }) | null {
  if (!p.sex || !p.birthDate || !p.heightCm || weightKg === null) return null;
  const activity = (p.activityLevel in ACTIVITY_LEVELS ? p.activityLevel : "ligero") as ActivityLevel;
  try {
    const e = energyNeeds(
      { sex: p.sex, weightKg, heightCm: p.heightCm, ageYears: ageFromBirthDate(p.birthDate) },
      activity,
      "mifflin",
      goalAdjustment(p.goal),
    );
    return { ...e, targetKcal: Math.min(6000, Math.max(1200, Math.round(e.targetKcal / 10) * 10)), goal: p.goal };
  } catch {
    return null;
  }
}

/** Alimentos que se pueden usar para el paciente: la base común y los propios de su nutricionista. */
export function foodPool(nutritionistId: number) {
  return db
    .select()
    .from(schema.foods)
    .where(or(isNull(schema.foods.nutritionistId), eq(schema.foods.nutritionistId, nutritionistId)))
    .all();
}
