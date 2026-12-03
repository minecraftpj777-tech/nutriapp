import { and, eq } from "drizzle-orm";
import { planView } from "@nutriapp/core";
import { db, schema } from "@/db";
import { json, options, withClient } from "@/lib/api";
import { getPlanItems } from "@/lib/plans";
import { foodPool } from "@/lib/profile";

export const OPTIONS = options;

/** Plan activo del cliente con totales por comida, por día, cambios equivalentes y lista de la compra semanal. */
export const GET = withClient((_req, { patient }) => {
  const plan = db
    .select()
    .from(schema.mealPlans)
    .where(and(eq(schema.mealPlans.patientId, patient.id), eq(schema.mealPlans.active, true)))
    .get();
  if (!plan) return json({ plan: null });
  const items = getPlanItems(plan.id).map((r) => ({ id: r.item.id, mealType: r.item.mealType, grams: r.item.grams, food: r.food }));
  // Los cambios se buscan entre la base común y los alimentos propios de su nutricionista
  const view = planView(items, foodPool(patient.nutritionistId));
  return json({ plan: { id: plan.id, title: plan.title, notes: plan.notes, targetKcal: plan.targetKcal }, ...view });
});
