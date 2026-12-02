import { and, eq, isNull, or } from "drizzle-orm";
import { MEAL_TYPES, equivalents, nutrientsFor, planTotals, roundNutrients, shoppingList } from "@nutriapp/core";
import { db, schema } from "@/db";
import { json, options, withClient } from "@/lib/api";
import { getPlanItems } from "@/lib/plans";

export const OPTIONS = options;

/** Plan activo del cliente con totales por comida, por día y lista de la compra semanal. */
export const GET = withClient((_req, { patient }) => {
  const plan = db
    .select()
    .from(schema.mealPlans)
    .where(and(eq(schema.mealPlans.patientId, patient.id), eq(schema.mealPlans.active, true)))
    .get();
  if (!plan) return json({ plan: null });
  const rows = getPlanItems(plan.id);
  const items = rows.map((r) => ({ mealType: r.item.mealType, grams: r.item.grams, food: r.food }));
  const totals = planTotals(items);
  // Alimentos que el cliente puede usar como cambio (misma categoría y misma energía)
  const pool = db
    .select()
    .from(schema.foods)
    .where(or(isNull(schema.foods.nutritionistId), eq(schema.foods.nutritionistId, patient.nutritionistId)))
    .all();
  const meals = MEAL_TYPES.map((m) => ({
    id: m.id,
    label: m.label,
    totals: totals.byMeal[m.id] ?? null,
    items: rows
      .filter((r) => r.item.mealType === m.id)
      .map((r) => ({
        id: r.item.id,
        name: r.food.name,
        grams: r.item.grams,
        nutrients: roundNutrients(nutrientsFor(r.food, r.item.grams)),
        swaps: equivalents(r.food, r.item.grams, pool, 3),
      })),
  })).filter((m) => m.items.length > 0);
  return json({
    plan: { id: plan.id, title: plan.title, notes: plan.notes, targetKcal: plan.targetKcal },
    day: totals.day,
    meals,
    shopping: shoppingList(items, 7),
  });
});
