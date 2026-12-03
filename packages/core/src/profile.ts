// Datos básicos que el cliente da al empezar (sexo, edad, peso, altura, actividad, objetivo,
// tipo de alimentación) y lo que se calcula con ellos: calorías del día y vista del plan.
import {
  ACTIVITY_LEVELS,
  MEAL_TYPES,
  ageFromBirthDate,
  energyNeeds,
  nutrientsFor,
  planTotals,
  roundNutrients,
  shoppingList,
  type ActivityLevel,
  type EnergyResult,
  type Nutrients,
  type Sex,
  type ShoppingItem,
} from "./index";
import { DIET_RESTRICTIONS, equivalents, type Equivalent, type GenFood, type Restriction } from "./planning";

/** Objetivos que puede elegir el cliente y el ajuste de calorías que suponen (orientativo). */
export const GOALS = {
  perder_peso: { label: "Perder peso", adjustmentPct: -15 },
  mantener: { label: "Mantener mi peso", adjustmentPct: 0 },
  ganar_musculo: { label: "Ganar masa muscular", adjustmentPct: 10 },
  comer_mejor: { label: "Comer mejor y tener más energía", adjustmentPct: 0 },
} as const;

export type Goal = keyof typeof GOALS;

/** Ajuste de calorías para un objetivo guardado como texto (id o etiqueta); 0 si no se reconoce. */
export function goalAdjustment(goal: string | null | undefined): number {
  if (!goal) return 0;
  const g = Object.entries(GOALS).find(([id, v]) => id === goal || v.label.toLowerCase() === goal.trim().toLowerCase());
  return g ? g[1].adjustmentPct : 0;
}

export interface Profile {
  sex: Sex;
  birthDate: string; // AAAA-MM-DD
  weightKg: number;
  heightCm: number;
  activityLevel: ActivityLevel;
  goal: Goal;
  restrictions: Restriction[];
  allergies: string;
}

/** "31/12/1990" o "1990-12-31" → "1990-12-31"; null si no es una fecha real. */
export function parseBirthDate(input: string): string | null {
  const t = input.trim();
  let y: number, m: number, d: number;
  let match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t);
  if (match) [d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
  else if ((match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t))) [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  else return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const num = (v: unknown) => (typeof v === "number" ? v : Number(String(v ?? "").replace(",", ".")));

/** Comprueba los datos del cliente. Devuelve el perfil limpio o el primer error, en español. */
export function validateProfile(raw: unknown, today: Date = new Date()): { profile: Profile } | { error: string } {
  const r = (raw ?? {}) as Record<string, unknown>;
  if (r.sex !== "hombre" && r.sex !== "mujer") return { error: "Indica tu sexo" };
  const birthDate = parseBirthDate(String(r.birthDate ?? ""));
  if (!birthDate) return { error: "Escribe tu fecha de nacimiento así: 31/12/1990" };
  const age = ageFromBirthDate(birthDate, today);
  if (age < 14 || age > 100) return { error: "La edad debe estar entre 14 y 100 años" };
  const weightKg = num(r.weightKg);
  if (!(weightKg >= 30 && weightKg <= 300)) return { error: "Escribe tu peso en kg (entre 30 y 300)" };
  const heightCm = num(r.heightCm);
  if (!(heightCm >= 120 && heightCm <= 230)) return { error: "Escribe tu altura en cm (entre 120 y 230)" };
  if (typeof r.activityLevel !== "string" || !(r.activityLevel in ACTIVITY_LEVELS)) return { error: "Elige tu nivel de actividad" };
  if (typeof r.goal !== "string" || !(r.goal in GOALS)) return { error: "Elige tu objetivo" };
  const restrictions = (Array.isArray(r.restrictions) ? r.restrictions : []).filter(
    (x): x is Restriction => typeof x === "string" && x in DIET_RESTRICTIONS,
  );
  const allergies = typeof r.allergies === "string" ? r.allergies.trim().slice(0, 500) : "";
  return {
    profile: {
      sex: r.sex,
      birthDate,
      weightKg: Math.round(weightKg * 10) / 10,
      heightCm: Math.round(heightCm),
      activityLevel: r.activityLevel as ActivityLevel,
      goal: r.goal as Goal,
      restrictions: [...new Set(restrictions)],
      allergies,
    },
  };
}

/** Calorías del día según los datos y el objetivo (Mifflin-St Jeor), entre 1200 y 6000 kcal. */
export function profileEnergy(p: Pick<Profile, "sex" | "birthDate" | "weightKg" | "heightCm" | "activityLevel" | "goal">, today: Date = new Date()): EnergyResult {
  const e = energyNeeds(
    { sex: p.sex, weightKg: p.weightKg, heightCm: p.heightCm, ageYears: ageFromBirthDate(p.birthDate, today) },
    p.activityLevel,
    "mifflin",
    GOALS[p.goal].adjustmentPct,
  );
  return { ...e, targetKcal: Math.min(6000, Math.max(1200, Math.round(e.targetKcal / 10) * 10)) };
}

export interface PlanViewItem {
  id: number;
  mealType: string;
  grams: number;
  food: GenFood;
}

export interface PlanView {
  day: Nutrients;
  meals: {
    id: string;
    label: string;
    totals: Nutrients | null;
    items: { id: number; name: string; grams: number; nutrients: Nutrients; swaps: Equivalent[] }[];
  }[];
  shopping: ShoppingItem[];
}

/** Plan listo para la app: comidas con totales, cambios equivalentes y lista de la compra semanal. */
export function planView(items: PlanViewItem[], pool: GenFood[]): PlanView {
  const totals = planTotals(items);
  const meals = MEAL_TYPES.map((m) => ({
    id: m.id,
    label: m.label,
    totals: totals.byMeal[m.id] ?? null,
    items: items
      .filter((i) => i.mealType === m.id)
      .map((i) => ({
        id: i.id,
        name: i.food.name,
        grams: i.grams,
        nutrients: roundNutrients(nutrientsFor(i.food, i.grams)),
        swaps: equivalents(i.food, i.grams, pool, 3),
      })),
  })).filter((m) => m.items.length > 0);
  return { day: totals.day, meals, shopping: shoppingList(items, 7) };
}
