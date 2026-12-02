import "server-only";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";

export function getPlanItems(planId: number) {
  return db
    .select({ item: schema.mealPlanItems, food: schema.foods })
    .from(schema.mealPlanItems)
    .innerJoin(schema.foods, eq(schema.foods.id, schema.mealPlanItems.foodId))
    .where(eq(schema.mealPlanItems.planId, planId))
    .orderBy(asc(schema.mealPlanItems.id))
    .all();
}
