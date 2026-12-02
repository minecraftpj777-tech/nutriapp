import { describe, expect, it } from "vitest";
import {
  LAB_MARKERS,
  allowedFoods,
  equivalents,
  formatEuros,
  generatePlan,
  labFlag,
  labMarker,
  nextInvoiceNumber,
  parseEuros,
  planTotals,
  totalWithVat,
  type GenFood,
} from "./index";

describe("analíticas", () => {
  it("marca valores fuera de rango", () => {
    const g = labMarker("glucosa")!;
    expect(labFlag(g, 65)).toBe("bajo");
    expect(labFlag(g, 90)).toBe("normal");
    expect(labFlag(g, 126)).toBe("alto");
    expect(labFlag(labMarker("hdl")!, 35)).toBe("bajo");
    expect(new Set(LAB_MARKERS.map((m) => m.id)).size).toBe(LAB_MARKERS.length);
  });
});

describe("dinero", () => {
  it("parsea euros", () => {
    expect(parseEuros("45,50")).toBe(4550);
    expect(parseEuros("45.5")).toBe(4550);
    expect(parseEuros("60")).toBe(6000);
    expect(parseEuros("0,07")).toBe(7);
    expect(parseEuros("1.234,5")).toBeNaN();
    expect(parseEuros("abc")).toBeNaN();
    expect(parseEuros("-5")).toBeNaN();
  });
  it("calcula IVA y formatea", () => {
    expect(totalWithVat(5000, 21)).toEqual({ vatCents: 1050, totalCents: 6050 });
    expect(totalWithVat(3333, 21)).toEqual({ vatCents: 700, totalCents: 4033 });
    expect(totalWithVat(5000, 0)).toEqual({ vatCents: 0, totalCents: 5000 });
    expect(formatEuros(123456)).toBe("1.234,56 €");
    expect(formatEuros(5)).toBe("0,05 €");
  });
  it("numera facturas por año", () => {
    expect(nextInvoiceNumber(2026, [])).toBe("2026-0001");
    expect(nextInvoiceNumber(2026, ["2025-0009", "2026-0001", "2026-0012"])).toBe("2026-0013");
  });
});

const F = (id: number, name: string, category: string, kcal: number, protein: number, carbs: number, fat: number): GenFood => ({
  id, name, category, kcal, protein, carbs, fat,
});
const foods: GenFood[] = [
  F(1, "Leche semidesnatada", "Lácteos", 46, 3.3, 4.8, 1.6),
  F(2, "Yogur natural", "Lácteos", 61, 3.5, 4.7, 3.3),
  F(3, "Copos de avena", "Cereales", 379, 13, 60, 6.5),
  F(4, "Pan integral", "Cereales", 247, 10, 41, 3.4),
  F(5, "Arroz blanco, crudo", "Cereales", 354, 7, 78, 0.9),
  F(6, "Lentejas, crudas", "Legumbres", 352, 25, 50, 1.1),
  F(7, "Manzana", "Frutas", 52, 0.3, 12, 0.2),
  F(8, "Plátano", "Frutas", 89, 1.1, 20, 0.3),
  F(9, "Almendras", "Frutos secos", 579, 21, 9, 50),
  F(10, "Pechuga de pollo, cruda", "Carnes", 113, 23, 0, 2),
  F(11, "Merluza, cruda", "Pescados", 86, 17, 0, 1.8),
  F(12, "Huevo de gallina", "Huevos", 143, 12.5, 0.7, 9.5),
  F(13, "Brócoli", "Verduras", 34, 2.8, 4, 0.4),
  F(14, "Aceite de oliva virgen extra", "Grasas", 899, 0, 0, 99.9),
  F(15, "Patata, cruda", "Tubérculos", 77, 2, 17, 0.1),
  F(16, "Gambas, crudas", "Pescados", 85, 18, 0.9, 1),
  F(17, "Tofu firme", "Proteína vegetal", 144, 15.5, 2, 8.5),
];

describe("generador de menús", () => {
  it("se acerca al objetivo calórico y cubre las 5 comidas", () => {
    for (const target of [1500, 2000, 2800]) {
      for (const variant of [0, 1, 2, 3]) {
        const items = generatePlan(target, foods, { variant });
        const byId = new Map(foods.map((f) => [f.id, f]));
        const t = planTotals(items.map((i) => ({ mealType: i.mealType, grams: i.grams, food: byId.get(i.foodId)! })));
        expect(Math.abs(t.day.kcal - target) / target).toBeLessThan(0.05);
        expect(new Set(items.map((i) => i.mealType)).size).toBe(5);
        expect(items.every((i) => i.grams >= 5 && i.grams % 5 === 0)).toBe(true);
      }
    }
  });
  it("respeta restricciones", () => {
    const veg = generatePlan(2000, foods, { restrictions: ["vegano"] });
    const ids = new Set(veg.map((i) => i.foodId));
    for (const id of [1, 2, 10, 11, 12, 16]) expect(ids.has(id)).toBe(false);
    expect(allowedFoods(foods, ["sin_marisco"]).some((f) => f.id === 16)).toBe(false);
    expect(allowedFoods(foods, ["sin_gluten"]).some((f) => f.id === 3 || f.id === 4)).toBe(false);
  });
  it("las variantes cambian el menú", () => {
    const a = generatePlan(2000, foods, { variant: 0 }).map((i) => i.foodId).join();
    const b = generatePlan(2000, foods, { variant: 1 }).map((i) => i.foodId).join();
    expect(a).not.toBe(b);
  });
  it("rechaza objetivos absurdos", () => {
    expect(() => generatePlan(300, foods)).toThrow();
  });
});

describe("equivalencias", () => {
  it("misma energía y misma categoría", () => {
    const eq = equivalents(foods[9], 150, foods); // 150 g pollo = 169,5 kcal
    expect(eq.length).toBe(0); // no hay más carnes
    const eq2 = equivalents(foods[10], 200, foods); // 200 g merluza = 172 kcal
    expect(eq2[0]).toEqual({ foodId: 16, name: "Gambas, crudas", grams: 200 }); // 172/85*100 = 202 -> 200
    const eq3 = equivalents(foods[4], 80, foods); // arroz 80 g = 283 kcal
    expect(eq3.map((e) => e.name)).toContain("Pan integral");
    expect(eq3.find((e) => e.name === "Pan integral")!.grams).toBe(115); // 283.2/247*100 = 114.7
  });
});
