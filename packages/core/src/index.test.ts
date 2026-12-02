import { describe, expect, it } from "vitest";
import {
  ageFromBirthDate,
  bmi,
  bmiCategory,
  energyNeeds,
  energySplit,
  formatGrams,
  harrisBenedict,
  macrosFromSplit,
  mifflinStJeor,
  planTotals,
  shoppingList,
  waistHipRatio,
} from "./index";

const man = { sex: "hombre" as const, weightKg: 80, heightCm: 180, ageYears: 30 };
const woman = { sex: "mujer" as const, weightKg: 60, heightCm: 165, ageYears: 25 };

describe("ecuaciones de gasto energético", () => {
  it("Mifflin-St Jeor", () => {
    // 10*80 + 6.25*180 - 5*30 + 5 = 1780
    expect(mifflinStJeor(man)).toBe(1780);
    // 10*60 + 6.25*165 - 5*25 - 161 = 1345.25
    expect(mifflinStJeor(woman)).toBeCloseTo(1345.25, 2);
  });

  it("Harris-Benedict revisada", () => {
    // 88.362 + 13.397*80 + 4.799*180 - 5.677*30 = 1853.632
    expect(harrisBenedict(man)).toBeCloseTo(1853.632, 3);
    // 447.593 + 9.247*60 + 3.098*165 - 4.33*25 = 1405.333
    expect(harrisBenedict(woman)).toBeCloseTo(1405.333, 3);
  });

  it("gasto total con actividad y ajuste", () => {
    const r = energyNeeds(man, "moderado", "mifflin", -15);
    expect(r.restingKcal).toBe(1780);
    expect(r.totalKcal).toBe(2759); // 1780 * 1.55
    expect(r.targetKcal).toBe(2345); // 2759 * 0.85 = 2345.15
  });

  it("rechaza datos no válidos", () => {
    expect(() => mifflinStJeor({ ...man, weightKg: 0 })).toThrow();
  });
});

describe("antropometría", () => {
  it("edad", () => {
    expect(ageFromBirthDate("1990-06-15", new Date("2026-06-14T12:00:00"))).toBe(35);
    expect(ageFromBirthDate("1990-06-15", new Date("2026-06-15T12:00:00"))).toBe(36);
  });

  it("IMC y categoría", () => {
    expect(bmi(80, 180)).toBe(24.7);
    expect(bmiCategory(24.7)).toBe("Normopeso");
    expect(bmiCategory(18.4)).toBe("Bajo peso");
    expect(bmiCategory(30)).toBe("Obesidad grado I");
  });

  it("índice cintura-cadera", () => {
    expect(waistHipRatio(80, 100)).toBe(0.8);
  });
});

describe("macros y planes", () => {
  it("convierte porcentajes a gramos", () => {
    expect(macrosFromSplit(2000, { proteinPct: 20, carbsPct: 50, fatPct: 30 })).toEqual({
      proteinG: 100,
      carbsG: 250,
      fatG: 67,
    });
    expect(() => macrosFromSplit(2000, { proteinPct: 20, carbsPct: 50, fatPct: 20 })).toThrow();
  });

  const arroz = { id: 1, name: "Arroz", kcal: 350, protein: 7, carbs: 77, fat: 1, fiber: 1.4 };
  const pollo = { id: 2, name: "Pollo", kcal: 120, protein: 22, carbs: 0, fat: 3, fiber: 0 };
  const items = [
    { mealType: "comida", grams: 80, food: arroz },
    { mealType: "comida", grams: 150, food: pollo },
    { mealType: "cena", grams: 100, food: pollo },
  ];

  it("totales por comida y por día", () => {
    const t = planTotals(items);
    expect(t.byMeal.comida.kcal).toBe(460); // 280 + 180
    expect(t.byMeal.cena.protein).toBe(22);
    expect(t.day.kcal).toBe(580);
    expect(t.day.protein).toBe(60.6); // 5.6 + 33 + 22
  });

  it("reparto de energía", () => {
    expect(energySplit({ kcal: 0, protein: 25, carbs: 50, fat: 0, fiber: 0 })).toEqual({
      proteinPct: 33,
      carbsPct: 67,
      fatPct: 0,
    });
  });

  it("lista de la compra semanal", () => {
    expect(shoppingList(items, 7)).toEqual([
      { foodId: 1, name: "Arroz", grams: 560 },
      { foodId: 2, name: "Pollo", grams: 1750 },
    ]);
    expect(formatGrams(1750)).toBe("1,8 kg");
    expect(formatGrams(560)).toBe("560 g");
  });
});
