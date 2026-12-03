import { describe, expect, it } from "vitest";
import { generatePlan, parseBirthDate, planView, profileEnergy, validateProfile, goalAdjustment } from "./index";

const today = new Date("2026-12-03T12:00:00");
const raw = { sex: "mujer", birthDate: "15/06/1990", weightKg: "68,5", heightCm: "165", activityLevel: "moderado", goal: "perder_peso", restrictions: ["vegetariano", "nada"], allergies: " nueces " };

describe("perfil del cliente", () => {
  it("entiende fechas en formato español y rechaza fechas imposibles", () => {
    expect(parseBirthDate("15/06/1990")).toBe("1990-06-15");
    expect(parseBirthDate("1990-06-15")).toBe("1990-06-15");
    expect(parseBirthDate("31/02/1990")).toBeNull();
    expect(parseBirthDate("ayer")).toBeNull();
  });

  it("valida y limpia los datos", () => {
    const r = validateProfile(raw, today);
    expect("profile" in r && r.profile).toEqual({
      sex: "mujer", birthDate: "1990-06-15", weightKg: 68.5, heightCm: 165, activityLevel: "moderado", goal: "perder_peso", restrictions: ["vegetariano"], allergies: "nueces",
    });
    expect(validateProfile({ ...raw, weightKg: "5" }, today)).toEqual({ error: "Escribe tu peso en kg (entre 30 y 300)" });
    expect(validateProfile({ ...raw, birthDate: "01/01/2020" }, today)).toEqual({ error: "La edad debe estar entre 14 y 100 años" });
    expect(validateProfile({ ...raw, goal: "x" }, today)).toEqual({ error: "Elige tu objetivo" });
  });

  it("calcula las calorías con Mifflin-St Jeor y el objetivo", () => {
    const r = validateProfile(raw, today);
    if (!("profile" in r)) throw new Error();
    // 10*68,5 + 6,25*165 - 5*36 - 161 = 1375,25 → ×1,55 = 2131,6 → -15 % = 1811,9 → 1810
    const e = profileEnergy(r.profile, today);
    expect(e.restingKcal).toBe(1375);
    expect(e.totalKcal).toBe(2132);
    expect(e.targetKcal).toBe(1810);
    expect(goalAdjustment("Ganar masa muscular")).toBe(10);
    expect(goalAdjustment("otra cosa")).toBe(0);
  });

  it("monta la vista del plan con totales, cambios y compra", () => {
    const foods = [
      { id: 1, name: "Avena", category: "Cereales", kcal: 370, protein: 13, carbs: 60, fat: 7 },
      { id: 2, name: "Pan integral", category: "Cereales", kcal: 250, protein: 9, carbs: 45, fat: 3 },
      { id: 3, name: "Lentejas", category: "Legumbres", kcal: 330, protein: 24, carbs: 50, fat: 1.5 },
    ];
    const items = generatePlan(1800, foods).map((g, i) => ({ id: i + 1, mealType: g.mealType, grams: g.grams, food: foods.find((f) => f.id === g.foodId)! }));
    const v = planView(items, foods);
    expect(v.meals.length).toBeGreaterThan(0);
    expect(Math.abs(v.day.kcal - 1800)).toBeLessThan(60);
    expect(v.shopping.every((s) => s.grams > 0)).toBe(true);
  });
});
