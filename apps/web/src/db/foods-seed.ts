// Base inicial de alimentos comunes, valores por 100 g de porción comestible.
// Son valores de referencia orientativos (redondeados de tablas de composición públicas).
// Antes de usar la app en consulta real conviene importar la tabla BEDCA desde
// "Alimentos > Importar CSV", que sustituye o amplía esta lista.

export type SeedFood = [
  name: string,
  category: string,
  kcal: number,
  protein: number,
  carbs: number,
  fat: number,
  fiber: number,
];

export const SEED_SOURCE = "Referencia orientativa";

export const SEED_FOODS: SeedFood[] = [
  // Cereales y derivados
  ["Arroz blanco, crudo", "Cereales", 354, 7, 78, 0.9, 1.4],
  ["Arroz integral, crudo", "Cereales", 362, 7.5, 76, 2.7, 3.5],
  ["Pasta, cruda", "Cereales", 359, 12.5, 72, 1.5, 3],
  ["Pan blanco", "Cereales", 261, 8.5, 51, 1.6, 3.5],
  ["Pan integral", "Cereales", 247, 10, 41, 3.4, 7],
  ["Copos de avena", "Cereales", 379, 13, 60, 6.5, 10],
  ["Quinoa, cruda", "Cereales", 368, 14, 64, 6, 7],
  ["Patata, cruda", "Tubérculos", 77, 2, 17, 0.1, 2.2],
  ["Boniato, crudo", "Tubérculos", 86, 1.6, 20, 0.1, 3],
  // Legumbres
  ["Lentejas, crudas", "Legumbres", 352, 25, 50, 1.1, 11],
  ["Garbanzos, crudos", "Legumbres", 364, 19, 55, 6, 15],
  ["Alubias blancas, crudas", "Legumbres", 333, 23, 45, 0.9, 16],
  ["Garbanzos cocidos, en conserva", "Legumbres", 119, 7, 15, 2.5, 5],
  // Carnes y pescados
  ["Pechuga de pollo, cruda", "Carnes", 113, 23, 0, 2, 0],
  ["Pavo, pechuga cruda", "Carnes", 107, 24, 0, 1, 0],
  ["Ternera magra, cruda", "Carnes", 131, 21, 0, 5, 0],
  ["Lomo de cerdo, crudo", "Carnes", 143, 21, 0, 6.5, 0],
  ["Jamón serrano", "Carnes", 241, 31, 0, 13, 0],
  ["Merluza, cruda", "Pescados", 86, 17, 0, 1.8, 0],
  ["Salmón, crudo", "Pescados", 208, 20, 0, 13, 0],
  ["Atún en lata al natural", "Pescados", 116, 26, 0, 1, 0],
  ["Sardinas, crudas", "Pescados", 151, 18, 0, 8.5, 0],
  ["Gambas, crudas", "Pescados", 85, 18, 0.9, 1, 0],
  // Huevos y lácteos
  ["Huevo de gallina", "Huevos", 143, 12.5, 0.7, 9.5, 0],
  ["Clara de huevo", "Huevos", 52, 11, 0.7, 0.2, 0],
  ["Leche entera", "Lácteos", 64, 3.2, 4.7, 3.6, 0],
  ["Leche semidesnatada", "Lácteos", 46, 3.3, 4.8, 1.6, 0],
  ["Leche desnatada", "Lácteos", 34, 3.4, 4.9, 0.1, 0],
  ["Yogur natural", "Lácteos", 61, 3.5, 4.7, 3.3, 0],
  ["Yogur griego natural", "Lácteos", 115, 6, 4, 8.5, 0],
  ["Queso fresco batido 0 %", "Lácteos", 46, 8, 3.5, 0.2, 0],
  ["Queso fresco tipo Burgos", "Lácteos", 174, 12, 3, 12.5, 0],
  ["Queso curado", "Lácteos", 400, 26, 0.5, 33, 0],
  ["Bebida de soja sin azúcar", "Lácteos", 33, 3.3, 0.6, 1.8, 0.5],
  // Verduras
  ["Tomate", "Verduras", 18, 0.9, 3.5, 0.2, 1.2],
  ["Lechuga", "Verduras", 15, 1.4, 2, 0.2, 1.3],
  ["Espinacas", "Verduras", 23, 2.9, 1.4, 0.4, 2.2],
  ["Brócoli", "Verduras", 34, 2.8, 4, 0.4, 2.6],
  ["Calabacín", "Verduras", 17, 1.2, 2.2, 0.3, 1],
  ["Zanahoria", "Verduras", 41, 0.9, 8, 0.2, 2.8],
  ["Cebolla", "Verduras", 40, 1.1, 8, 0.1, 1.7],
  ["Pimiento rojo", "Verduras", 31, 1, 4.5, 0.3, 2.1],
  ["Judías verdes", "Verduras", 31, 1.8, 4.5, 0.2, 2.7],
  ["Champiñones", "Verduras", 22, 3.1, 1, 0.3, 1],
  ["Pepino", "Verduras", 15, 0.7, 2.2, 0.1, 0.5],
  // Frutas
  ["Manzana", "Frutas", 52, 0.3, 12, 0.2, 2.4],
  ["Plátano", "Frutas", 89, 1.1, 20, 0.3, 2.6],
  ["Naranja", "Frutas", 47, 0.9, 9, 0.1, 2.4],
  ["Fresas", "Frutas", 32, 0.7, 5.7, 0.3, 2],
  ["Pera", "Frutas", 57, 0.4, 12, 0.1, 3.1],
  ["Kiwi", "Frutas", 61, 1.1, 10, 0.5, 3],
  ["Uvas", "Frutas", 69, 0.7, 16, 0.2, 0.9],
  ["Sandía", "Frutas", 30, 0.6, 7, 0.2, 0.4],
  ["Aguacate", "Frutas", 160, 2, 1.8, 15, 6.7],
  // Grasas y frutos secos
  ["Aceite de oliva virgen extra", "Grasas", 899, 0, 0, 99.9, 0],
  ["Almendras", "Frutos secos", 579, 21, 9, 50, 12.5],
  ["Nueces", "Frutos secos", 654, 15, 7, 65, 6.7],
  ["Cacahuetes", "Frutos secos", 567, 26, 8, 49, 8.5],
  ["Crema de cacahuete 100 %", "Frutos secos", 588, 25, 12, 50, 6],
  // Otros
  ["Chocolate negro 85 %", "Otros", 580, 10, 19, 49, 12],
  ["Miel", "Otros", 304, 0.3, 82, 0, 0.2],
  ["Tofu firme", "Proteína vegetal", 144, 15.5, 2, 8.5, 2],
  ["Hummus", "Proteína vegetal", 166, 8, 9, 10, 6],
];
