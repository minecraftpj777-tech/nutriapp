// Crea datos de demostración: npm run db:seed -w web
// Nutricionista: demo@nutriapp.es / demo1234 · Cliente: cliente@nutriapp.es / demo1234
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { openDb } from "../src/db/open";
import * as schema from "../src/db/schema";

const db = openDb();
const PASSWORD = "demo1234";

async function main() {
  if (db.select().from(schema.users).where(eq(schema.users.email, "demo@nutriapp.es")).get()) {
    console.log("Los datos de demostración ya existen.");
    return;
  }
  const hash = await bcrypt.hash(PASSWORD, 10);
  const nut = db.insert(schema.users).values({ email: "demo@nutriapp.es", passwordHash: hash, name: "Laura Gómez", role: "nutritionist" }).returning().get();
  const cli = db.insert(schema.users).values({ email: "cliente@nutriapp.es", passwordHash: hash, name: "Carlos Ruiz", role: "client" }).returning().get();
  const p = db
    .insert(schema.patients)
    .values({
      nutritionistId: nut.id,
      userId: cli.id,
      inviteCode: "DEMO2345",
      name: "Carlos Ruiz",
      email: "cliente@nutriapp.es",
      birthDate: "1990-04-12",
      sex: "hombre",
      heightCm: 178,
      activityLevel: "moderado",
      goal: "Pérdida de grasa",
      allergies: "Ninguna",
    })
    .returning()
    .get();
  db.insert(schema.patients).values({ nutritionistId: nut.id, inviteCode: "DEMO6789", name: "Marta López", sex: "mujer", birthDate: "1995-09-03", heightCm: 164, goal: "Mejorar hábitos" }).run();

  const today = new Date();
  const iso = (daysAgo: number) => new Date(today.getTime() - daysAgo * 864e5).toISOString().slice(0, 10);
  [[56, 88.4, 24.5], [42, 87.1, 23.9], [28, 86.0, 23.2], [14, 85.2, 22.6], [0, 84.3, 22.1]].forEach(([d, w, f]) =>
    db.insert(schema.measurements).values({ patientId: p.id, date: iso(d), weightKg: w, bodyFatPct: f, waistCm: 96 - (56 - d) / 10 }).run(),
  );

  const food = (name: string) => {
    const f = db.select().from(schema.foods).where(eq(schema.foods.name, name)).get();
    if (!f) throw new Error("Falta el alimento " + name);
    return f.id;
  };
  const plan = db.insert(schema.mealPlans).values({ patientId: p.id, title: "Plan semana 1", targetKcal: 2200, active: true, notes: "Bebe al menos 2 litros de agua al día." }).returning().get();
  const items: [string, string, number][] = [
    ["desayuno", "Copos de avena", 60], ["desayuno", "Leche semidesnatada", 250], ["desayuno", "Plátano", 120],
    ["media_manana", "Yogur griego natural", 125], ["media_manana", "Nueces", 20],
    ["comida", "Arroz integral, crudo", 80], ["comida", "Pechuga de pollo, cruda", 180], ["comida", "Brócoli", 200], ["comida", "Aceite de oliva virgen extra", 15],
    ["merienda", "Pan integral", 60], ["merienda", "Jamón serrano", 40], ["merienda", "Manzana", 180],
    ["cena", "Merluza, cruda", 200], ["cena", "Patata, cruda", 200], ["cena", "Calabacín", 200], ["cena", "Aceite de oliva virgen extra", 10],
  ];
  db.insert(schema.mealPlanItems).values(items.map(([mealType, n, grams]) => ({ planId: plan.id, mealType, foodId: food(n), grams }))).run();

  const at = new Date(today);
  at.setDate(at.getDate() + 2);
  at.setHours(10, 0, 0, 0);
  db.insert(schema.appointments)
    .values({ nutritionistId: nut.id, patientId: p.id, startsAt: at.toISOString(), kind: "online", videoUrl: "https://meet.jit.si/NutriApp-demo-consulta" })
    .run();
  db.insert(schema.labResults)
    .values([
      { patientId: p.id, date: iso(56), marker: "glucosa", value: 108 },
      { patientId: p.id, date: iso(7), marker: "glucosa", value: 96 },
      { patientId: p.id, date: iso(7), marker: "colesterol_total", value: 212 },
    ])
    .run();
  db.update(schema.users)
    .set({ taxId: "00000000T", address: "Calle de Ejemplo 1, 28001 Madrid", invoiceNote: "Datos de demostración" })
    .where(eq(schema.users.id, nut.id))
    .run();
  db.insert(schema.payments)
    .values({
      nutritionistId: nut.id,
      patientId: p.id,
      date: iso(56),
      concept: "Bono 4 consultas",
      baseCents: 16000,
      vatPct: 0,
      totalCents: 16000,
      method: "tarjeta",
      sessions: 4,
      invoiceNumber: `${iso(56).slice(0, 4)}-0001`,
    })
    .run();
  db.insert(schema.messages).values([
    { patientId: p.id, sender: "nutritionist", content: "¡Hola Carlos! Ya tienes tu plan en la app." },
    { patientId: p.id, sender: "client", content: "Gracias, ¿puedo cambiar la merluza por salmón?" },
  ]).run();
  console.log("Datos de demostración creados. Nutricionista: demo@nutriapp.es / demo1234 · Cliente: cliente@nutriapp.es / demo1234");
}

main();
