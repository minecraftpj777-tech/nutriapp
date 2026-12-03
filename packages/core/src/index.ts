// Cálculos nutricionales compartidos entre el panel web y la app móvil.
// Todas las funciones son puras y están cubiertas por pruebas en index.test.ts.

export type Sex = "hombre" | "mujer";

export const ACTIVITY_LEVELS = {
  sedentario: { label: "Sedentario (poco o ningún ejercicio)", factor: 1.2 },
  ligero: { label: "Ligero (1-3 días/semana)", factor: 1.375 },
  moderado: { label: "Moderado (3-5 días/semana)", factor: 1.55 },
  alto: { label: "Alto (6-7 días/semana)", factor: 1.725 },
  muy_alto: { label: "Muy alto (trabajo físico o 2 sesiones/día)", factor: 1.9 },
} as const;

export type ActivityLevel = keyof typeof ACTIVITY_LEVELS;

export const MEAL_TYPES = [
  { id: "desayuno", label: "Desayuno" },
  { id: "media_manana", label: "Media mañana" },
  { id: "comida", label: "Comida" },
  { id: "merienda", label: "Merienda" },
  { id: "cena", label: "Cena" },
] as const;

export type MealType = (typeof MEAL_TYPES)[number]["id"];

export function mealLabel(id: string): string {
  return MEAL_TYPES.find((m) => m.id === id)?.label ?? id;
}

export interface BodyData {
  sex: Sex;
  weightKg: number;
  heightCm: number;
  ageYears: number;
}

function assertBody(b: BodyData) {
  if (!(b.weightKg > 0) || !(b.heightCm > 0) || !(b.ageYears >= 0)) {
    throw new Error("Peso, altura y edad deben ser valores positivos");
  }
}

/** Gasto energético en reposo, ecuación de Mifflin-St Jeor (1990), en kcal/día. */
export function mifflinStJeor(b: BodyData): number {
  assertBody(b);
  const base = 10 * b.weightKg + 6.25 * b.heightCm - 5 * b.ageYears;
  return b.sex === "hombre" ? base + 5 : base - 161;
}

/** Gasto energético en reposo, Harris-Benedict revisada por Roza y Shizgal (1984), en kcal/día. */
export function harrisBenedict(b: BodyData): number {
  assertBody(b);
  return b.sex === "hombre"
    ? 88.362 + 13.397 * b.weightKg + 4.799 * b.heightCm - 5.677 * b.ageYears
    : 447.593 + 9.247 * b.weightKg + 3.098 * b.heightCm - 4.33 * b.ageYears;
}

export type Formula = "mifflin" | "harris";

export interface EnergyResult {
  restingKcal: number;
  totalKcal: number;
  targetKcal: number;
}

/**
 * Gasto energético total = reposo × factor de actividad.
 * adjustmentPct permite fijar un objetivo (p. ej. -15 para pérdida de peso, +10 para ganancia).
 */
export function energyNeeds(
  b: BodyData,
  activity: ActivityLevel,
  formula: Formula = "mifflin",
  adjustmentPct = 0,
): EnergyResult {
  const resting = formula === "mifflin" ? mifflinStJeor(b) : harrisBenedict(b);
  const total = resting * ACTIVITY_LEVELS[activity].factor;
  return {
    restingKcal: Math.round(resting),
    totalKcal: Math.round(total),
    targetKcal: Math.round(total * (1 + adjustmentPct / 100)),
  };
}

export function ageFromBirthDate(birthDate: string, today: Date = new Date()): number {
  const d = new Date(birthDate + "T00:00:00");
  if (Number.isNaN(d.getTime())) throw new Error("Fecha de nacimiento no válida");
  let age = today.getFullYear() - d.getFullYear();
  const m = today.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--;
  return age;
}

/** Índice de masa corporal (kg/m²) redondeado a 1 decimal. */
export function bmi(weightKg: number, heightCm: number): number {
  if (!(weightKg > 0) || !(heightCm > 0)) throw new Error("Peso y altura deben ser positivos");
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

/** Clasificación de la OMS para adultos. */
export function bmiCategory(value: number): string {
  if (value < 18.5) return "Bajo peso";
  if (value < 25) return "Normopeso";
  if (value < 30) return "Sobrepeso";
  if (value < 35) return "Obesidad grado I";
  if (value < 40) return "Obesidad grado II";
  return "Obesidad grado III";
}

/** Índice cintura-cadera redondeado a 2 decimales. */
export function waistHipRatio(waistCm: number, hipCm: number): number {
  if (!(waistCm > 0) || !(hipCm > 0)) throw new Error("Cintura y cadera deben ser positivas");
  return Math.round((waistCm / hipCm) * 100) / 100;
}

export interface MacroSplit {
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
}

export interface MacroGrams {
  proteinG: number;
  carbsG: number;
  fatG: number;
}

/** Convierte un reparto en porcentaje de energía a gramos (4 / 4 / 9 kcal por gramo). */
export function macrosFromSplit(kcal: number, split: MacroSplit): MacroGrams {
  const sum = split.proteinPct + split.carbsPct + split.fatPct;
  if (Math.abs(sum - 100) > 0.01) throw new Error("Los porcentajes deben sumar 100");
  return {
    proteinG: Math.round((kcal * split.proteinPct) / 100 / 4),
    carbsG: Math.round((kcal * split.carbsPct) / 100 / 4),
    fatG: Math.round((kcal * split.fatPct) / 100 / 9),
  };
}

export interface Per100g {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number | null;
}

export interface Nutrients {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export const ZERO: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };

export function nutrientsFor(food: Per100g, grams: number): Nutrients {
  const f = grams / 100;
  return {
    kcal: food.kcal * f,
    protein: food.protein * f,
    carbs: food.carbs * f,
    fat: food.fat * f,
    fiber: (food.fiber ?? 0) * f,
  };
}

export function addNutrients(a: Nutrients, b: Nutrients): Nutrients {
  return {
    kcal: a.kcal + b.kcal,
    protein: a.protein + b.protein,
    carbs: a.carbs + b.carbs,
    fat: a.fat + b.fat,
    fiber: a.fiber + b.fiber,
  };
}

export function roundNutrients(n: Nutrients): Nutrients {
  return {
    kcal: Math.round(n.kcal),
    protein: Math.round(n.protein * 10) / 10,
    carbs: Math.round(n.carbs * 10) / 10,
    fat: Math.round(n.fat * 10) / 10,
    fiber: Math.round(n.fiber * 10) / 10,
  };
}

export interface PlanItem {
  mealType: string;
  grams: number;
  food: Per100g & { id: number | string; name: string };
}

export interface PlanTotals {
  byMeal: Record<string, Nutrients>;
  day: Nutrients;
}

/** Totales por comida y por día de un plan, redondeados para mostrar. */
export function planTotals(items: PlanItem[]): PlanTotals {
  const byMeal: Record<string, Nutrients> = {};
  let day = ZERO;
  for (const it of items) {
    const n = nutrientsFor(it.food, it.grams);
    byMeal[it.mealType] = addNutrients(byMeal[it.mealType] ?? ZERO, n);
    day = addNutrients(day, n);
  }
  const rounded: Record<string, Nutrients> = {};
  for (const [k, v] of Object.entries(byMeal)) rounded[k] = roundNutrients(v);
  return { byMeal: rounded, day: roundNutrients(day) };
}

/** Porcentaje de energía que aporta cada macronutriente. */
export function energySplit(n: Nutrients): MacroSplit {
  const p = n.protein * 4;
  const c = n.carbs * 4;
  const f = n.fat * 9;
  const total = p + c + f;
  if (total === 0) return { proteinPct: 0, carbsPct: 0, fatPct: 0 };
  return {
    proteinPct: Math.round((p / total) * 100),
    carbsPct: Math.round((c / total) * 100),
    fatPct: Math.round((f / total) * 100),
  };
}

export interface ShoppingItem {
  foodId: number | string;
  name: string;
  grams: number;
}

/** Lista de la compra: suma los gramos de cada alimento del plan diario multiplicados por los días. */
export function shoppingList(items: PlanItem[], days = 7): ShoppingItem[] {
  if (!(days > 0)) throw new Error("El número de días debe ser positivo");
  const map = new Map<string, ShoppingItem>();
  for (const it of items) {
    const key = String(it.food.id);
    const prev = map.get(key);
    const grams = it.grams * days;
    if (prev) prev.grams += grams;
    else map.set(key, { foodId: it.food.id, name: it.food.name, grams });
  }
  return [...map.values()]
    .map((i) => ({ ...i, grams: Math.round(i.grams) }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

/** Formatea gramos como "850 g" o "1,2 kg". */
export function formatGrams(g: number): string {
  if (g >= 1000) return `${(g / 1000).toFixed(1).replace(".", ",")} kg`;
  return `${Math.round(g)} g`;
}

export * from "./labs";
export * from "./money";
export * from "./planning";
export * from "./profile";
