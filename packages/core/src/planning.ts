// Generador automático de menús y equivalencias de alimentos.
// El resultado es una propuesta: el nutricionista siempre la revisa y ajusta.

export interface GenFood {
  id: number;
  name: string;
  category: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface GenItem {
  mealType: string;
  foodId: number;
  grams: number;
}

/** Reparto de la energía del día entre comidas (%). */
export const MEAL_ENERGY: Record<string, number> = {
  desayuno: 20,
  media_manana: 10,
  comida: 35,
  merienda: 10,
  cena: 25,
};

/** Plantilla de cada comida: grupos de categorías y % de la energía de esa comida. */
const TEMPLATES: Record<string, { categories: string[]; pct: number }[]> = {
  desayuno: [
    { categories: ["Lácteos"], pct: 35 },
    { categories: ["Cereales"], pct: 45 },
    { categories: ["Frutas"], pct: 20 },
  ],
  media_manana: [
    { categories: ["Frutas"], pct: 50 },
    { categories: ["Frutos secos"], pct: 50 },
  ],
  comida: [
    { categories: ["Cereales", "Legumbres"], pct: 35 },
    { categories: ["Carnes", "Pescados", "Huevos", "Proteína vegetal"], pct: 35 },
    { categories: ["Verduras"], pct: 15 },
    { categories: ["Grasas"], pct: 15 },
  ],
  merienda: [
    { categories: ["Cereales"], pct: 40 },
    { categories: ["Lácteos"], pct: 30 },
    { categories: ["Frutas"], pct: 30 },
  ],
  cena: [
    { categories: ["Pescados", "Huevos", "Carnes", "Proteína vegetal"], pct: 40 },
    { categories: ["Tubérculos", "Cereales"], pct: 25 },
    { categories: ["Verduras"], pct: 20 },
    { categories: ["Grasas"], pct: 15 },
  ],
};

export const DIET_RESTRICTIONS = {
  vegetariano: { label: "Vegetariano", categories: ["Carnes", "Pescados"], words: ["jamon", "gamba", "atun"] },
  vegano: { label: "Vegano", categories: ["Carnes", "Pescados", "Huevos", "Lácteos"], words: ["miel", "jamon", "gamba", "atun", "hummus de yogur"] },
  sin_lactosa: { label: "Sin lactosa", categories: ["Lácteos"], words: ["leche", "queso", "yogur"] },
  sin_gluten: { label: "Sin gluten", categories: [], words: ["pan", "pasta", "avena", "trigo", "cebada", "centeno", "cuscus"] },
  sin_frutos_secos: { label: "Sin frutos secos", categories: ["Frutos secos"], words: ["almendra", "nuez", "nueces", "cacahuete", "avellana", "anacardo", "pistacho"] },
  sin_marisco: { label: "Sin marisco", categories: [], words: ["gamba", "langostino", "mejillon", "calamar", "pulpo", "almeja", "marisco"] },
  sin_huevo: { label: "Sin huevo", categories: ["Huevos"], words: ["huevo", "clara"] },
  sin_pescado: { label: "Sin pescado", categories: ["Pescados"], words: [] },
} as const;

export type Restriction = keyof typeof DIET_RESTRICTIONS;

export function normalizeText(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function allowedFoods(foods: GenFood[], restrictions: Restriction[]): GenFood[] {
  const cats = new Set<string>();
  const words: string[] = [];
  for (const r of restrictions) {
    DIET_RESTRICTIONS[r].categories.forEach((c) => cats.add(c));
    words.push(...DIET_RESTRICTIONS[r].words);
  }
  return foods.filter((f) => {
    if (cats.has(f.category)) return false;
    const n = normalizeText(f.name);
    return !words.some((w) => n.includes(w));
  });
}

const roundTo5 = (g: number) => Math.max(5, Math.round(g / 5) * 5);

/**
 * Propuesta de plan diario que reparte targetKcal entre comidas según MEAL_ENERGY y las plantillas.
 * variant cambia qué alimento se elige en cada grupo para obtener menús distintos.
 */
export function generatePlan(
  targetKcal: number,
  foods: GenFood[],
  opts: { restrictions?: Restriction[]; variant?: number } = {},
): GenItem[] {
  if (!(targetKcal >= 800 && targetKcal <= 6000)) throw new Error("El objetivo debe estar entre 800 y 6000 kcal");
  const pool = allowedFoods(foods, opts.restrictions ?? []).filter((f) => f.kcal > 0);
  const variant = Math.max(0, Math.floor(opts.variant ?? 0));
  const byCategory = new Map<string, GenFood[]>();
  for (const f of [...pool].sort((a, b) => a.name.localeCompare(b.name, "es"))) {
    const list = byCategory.get(f.category) ?? [];
    list.push(f);
    byCategory.set(f.category, list);
  }

  const picked: { mealType: string; food: GenFood; kcal: number }[] = [];
  let slot = 0;
  for (const [mealType, template] of Object.entries(TEMPLATES)) {
    const mealKcal = (targetKcal * MEAL_ENERGY[mealType]) / 100;
    for (const part of template) {
      const candidates = part.categories.flatMap((c) => byCategory.get(c) ?? []);
      slot++;
      if (candidates.length === 0) continue;
      const food = candidates[(variant * 7 + slot * 3) % candidates.length];
      picked.push({ mealType, food, kcal: (mealKcal * part.pct) / 100 });
    }
  }
  if (picked.length === 0) return [];

  // Escala para que la energía total coincida con el objetivo aunque falte algún grupo.
  const planned = picked.reduce((s, p) => s + p.kcal, 0);
  const factor = targetKcal / planned;
  return picked.map((p) => ({
    mealType: p.mealType,
    foodId: p.food.id,
    grams: roundTo5(((p.kcal * factor) / p.food.kcal) * 100),
  }));
}

export interface Equivalent {
  foodId: number;
  name: string;
  grams: number;
}

/**
 * Alimentos de la misma categoría que aportan la misma energía que `grams` de `food`,
 * ordenados por parecido en proteínas, hidratos y grasas.
 */
export function equivalents(food: GenFood, grams: number, foods: GenFood[], limit = 5): Equivalent[] {
  const kcal = (food.kcal * grams) / 100;
  if (kcal <= 0) return [];
  const share = (f: GenFood) => {
    const t = f.protein * 4 + f.carbs * 4 + f.fat * 9 || 1;
    return [(f.protein * 4) / t, (f.carbs * 4) / t, (f.fat * 9) / t];
  };
  const ref = share(food);
  return foods
    .filter((f) => f.id !== food.id && f.category === food.category && f.kcal > 0)
    .map((f) => {
      const sh = share(f);
      const dist = Math.abs(sh[0] - ref[0]) + Math.abs(sh[1] - ref[1]) + Math.abs(sh[2] - ref[2]);
      return { f, dist };
    })
    .sort((a, b) => a.dist - b.dist || a.f.name.localeCompare(b.f.name, "es"))
    .slice(0, limit)
    .map(({ f }) => ({ foodId: f.id, name: f.name, grams: roundTo5((kcal / f.kcal) * 100) }));
}
