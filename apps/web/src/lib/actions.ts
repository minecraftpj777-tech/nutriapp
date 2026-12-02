"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { ACTIVITY_LEVELS, MEAL_TYPES } from "@nutriapp/core";
import {
  endSession,
  getOwnedPatient,
  hashPassword,
  requireNutritionist,
  startSession,
  verifyPassword,
} from "./auth";
import { inviteCode, numOrNull, str, todayISO } from "./utils";

export type FormState = { error?: string; ok?: string } | undefined;

// ---------- Cuenta ----------

const registerSchema = z.object({
  name: z.string().trim().min(2, "Escribe tu nombre"),
  email: z.string().trim().toLowerCase().email("Email no válido"),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres"),
});

export async function registerAction(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = registerSchema.safeParse({
    name: fd.get("name"),
    email: fd.get("email"),
    password: fd.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email, password } = parsed.data;
  const exists = db.select().from(schema.users).where(eq(schema.users.email, email)).get();
  if (exists) return { error: "Ya existe una cuenta con ese email" };
  const user = db
    .insert(schema.users)
    .values({ name, email, passwordHash: await hashPassword(password), role: "nutritionist" })
    .returning()
    .get();
  await startSession(user.id, "nutritionist");
  redirect("/panel");
}

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const user = db.select().from(schema.users).where(eq(schema.users.email, email)).get();
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { error: "Email o contraseña incorrectos" };
  }
  if (user.role !== "nutritionist") {
    return { error: "Esta cuenta es de cliente. Entra desde la app móvil." };
  }
  await startSession(user.id, "nutritionist");
  redirect("/panel");
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}

// ---------- Pacientes ----------

const SEXES = ["hombre", "mujer"] as const;

function patientFields(fd: FormData) {
  const sex = str(fd.get("sex"));
  const activity = str(fd.get("activityLevel")) ?? "ligero";
  const heightCm = numOrNull(fd.get("heightCm"));
  return {
    name: str(fd.get("name")),
    email: str(fd.get("email"))?.toLowerCase() ?? null,
    phone: str(fd.get("phone")),
    birthDate: str(fd.get("birthDate")),
    sex: SEXES.includes(sex as (typeof SEXES)[number]) ? (sex as (typeof SEXES)[number]) : null,
    heightCm,
    activityLevel: activity in ACTIVITY_LEVELS ? activity : "ligero",
    goal: str(fd.get("goal")),
    allergies: str(fd.get("allergies")),
    clinicalHistory: str(fd.get("clinicalHistory")),
    medication: str(fd.get("medication")),
  };
}

function validatePatient(p: ReturnType<typeof patientFields>): string | null {
  if (!p.name || p.name.length < 2) return "Escribe el nombre del paciente";
  if (p.heightCm !== null && !(p.heightCm > 50 && p.heightCm < 250)) return "Altura no válida (en cm)";
  if (p.birthDate && Number.isNaN(new Date(p.birthDate).getTime())) return "Fecha de nacimiento no válida";
  if (p.email && !z.string().email().safeParse(p.email).success) return "Email no válido";
  return null;
}

export async function createPatientAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireNutritionist();
  const p = patientFields(fd);
  const err = validatePatient(p);
  if (err) return { error: err };
  const created = db
    .insert(schema.patients)
    .values({ ...p, name: p.name!, nutritionistId: me.id, inviteCode: inviteCode() })
    .returning()
    .get();
  revalidatePath("/pacientes");
  redirect(`/pacientes/${created.id}`);
}

export async function updatePatientAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireNutritionist();
  const id = Number(fd.get("patientId"));
  if (!getOwnedPatient(me.id, id)) return { error: "Paciente no encontrado" };
  const p = patientFields(fd);
  const err = validatePatient(p);
  if (err) return { error: err };
  db.update(schema.patients)
    .set({ ...p, name: p.name! })
    .where(eq(schema.patients.id, id))
    .run();
  revalidatePath(`/pacientes/${id}`);
  return { ok: "Datos guardados" };
}

export async function archivePatientAction(fd: FormData) {
  const me = await requireNutritionist();
  const id = Number(fd.get("patientId"));
  const p = getOwnedPatient(me.id, id);
  if (!p) return;
  db.update(schema.patients).set({ archived: !p.archived }).where(eq(schema.patients.id, id)).run();
  revalidatePath("/pacientes");
  revalidatePath(`/pacientes/${id}`);
}

// ---------- Mediciones ----------

export async function addMeasurementAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireNutritionist();
  const patientId = Number(fd.get("patientId"));
  if (!getOwnedPatient(me.id, patientId)) return { error: "Paciente no encontrado" };
  const m = {
    date: str(fd.get("date")) ?? todayISO(),
    weightKg: numOrNull(fd.get("weightKg")),
    bodyFatPct: numOrNull(fd.get("bodyFatPct")),
    muscleKg: numOrNull(fd.get("muscleKg")),
    waistCm: numOrNull(fd.get("waistCm")),
    hipCm: numOrNull(fd.get("hipCm")),
    notes: str(fd.get("notes")),
  };
  const nums = [m.weightKg, m.bodyFatPct, m.muscleKg, m.waistCm, m.hipCm];
  if (nums.every((v) => v === null)) return { error: "Introduce al menos una medida" };
  if (nums.some((v) => v !== null && !(v > 0))) return { error: "Las medidas deben ser números positivos" };
  if (m.bodyFatPct !== null && m.bodyFatPct >= 80) return { error: "El % de grasa no es válido" };
  if (m.weightKg !== null && m.weightKg > 400) return { error: "El peso no es válido" };
  db.insert(schema.measurements).values({ ...m, patientId, source: "consulta" }).run();
  revalidatePath(`/pacientes/${patientId}`);
  return { ok: "Medición guardada" };
}

export async function deleteMeasurementAction(fd: FormData) {
  const me = await requireNutritionist();
  const patientId = Number(fd.get("patientId"));
  if (!getOwnedPatient(me.id, patientId)) return;
  db.delete(schema.measurements)
    .where(and(eq(schema.measurements.id, Number(fd.get("id"))), eq(schema.measurements.patientId, patientId)))
    .run();
  revalidatePath(`/pacientes/${patientId}`);
}

// ---------- Notas de consulta ----------

export async function addNoteAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireNutritionist();
  const patientId = Number(fd.get("patientId"));
  if (!getOwnedPatient(me.id, patientId)) return { error: "Paciente no encontrado" };
  const content = str(fd.get("content"));
  if (!content) return { error: "La nota está vacía" };
  db.insert(schema.consultationNotes)
    .values({ patientId, content, date: str(fd.get("date")) ?? todayISO() })
    .run();
  revalidatePath(`/pacientes/${patientId}`);
  return { ok: "Nota guardada" };
}

// ---------- Alimentos ----------

const foodSchema = z.object({
  name: z.string().trim().min(2, "Escribe el nombre del alimento"),
  category: z.string().trim().min(1).default("Otros"),
  kcal: z.number().min(0).max(900, "Las kcal por 100 g no pueden superar 900"),
  protein: z.number().min(0).max(100),
  carbs: z.number().min(0).max(100),
  fat: z.number().min(0).max(100),
  fiber: z.number().min(0).max(100).nullable(),
});

function foodFrom(fd: FormData) {
  return foodSchema.safeParse({
    name: fd.get("name"),
    category: str(fd.get("category")) ?? "Otros",
    kcal: numOrNull(fd.get("kcal")) ?? NaN,
    protein: numOrNull(fd.get("protein")) ?? NaN,
    carbs: numOrNull(fd.get("carbs")) ?? NaN,
    fat: numOrNull(fd.get("fat")) ?? NaN,
    fiber: numOrNull(fd.get("fiber")),
  });
}

export async function createFoodAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireNutritionist();
  const parsed = foodFrom(fd);
  if (!parsed.success) return { error: "Revisa los valores: " + parsed.error.issues[0].message };
  if (parsed.data.protein + parsed.data.carbs + parsed.data.fat > 100) {
    return { error: "Proteínas, hidratos y grasas no pueden sumar más de 100 g por 100 g" };
  }
  db.insert(schema.foods).values({ ...parsed.data, nutritionistId: me.id, source: "propio" }).run();
  revalidatePath("/alimentos");
  return { ok: "Alimento añadido" };
}

export async function deleteFoodAction(fd: FormData) {
  const me = await requireNutritionist();
  const id = Number(fd.get("id"));
  const used = db.select().from(schema.mealPlanItems).where(eq(schema.mealPlanItems.foodId, id)).get();
  if (used) return;
  db.delete(schema.foods)
    .where(and(eq(schema.foods.id, id), eq(schema.foods.nutritionistId, me.id)))
    .run();
  revalidatePath("/alimentos");
}

/**
 * Importa alimentos desde CSV con cabecera:
 * nombre;categoria;kcal;proteinas;hidratos;grasas;fibra (separador ; o ,  — decimales con coma o punto)
 */
export async function importFoodsAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireNutritionist();
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Elige un archivo CSV" };
  if (file.size > 5_000_000) return { error: "El archivo supera 5 MB" };
  const text = (await file.text()).replace(/^﻿/, "");
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length < 2) return { error: "El CSV no tiene filas de datos" };
  const sep = lines[0].includes(";") ? ";" : ",";
  const rows: (typeof schema.foods.$inferInsert)[] = [];
  const errors: number[] = [];
  for (let i = 1; i < lines.length; i++) {
    const c = lines[i].split(sep).map((x) => x.trim().replace(/^"|"$/g, ""));
    const n = (x: string | undefined) => (x === undefined || x === "" ? NaN : Number(x.replace(",", ".")));
    const fiber = c[6] === undefined || c[6] === "" ? null : n(c[6]);
    const parsed = foodSchema.safeParse({
      name: c[0],
      category: c[1] || "Otros",
      kcal: n(c[2]),
      protein: n(c[3]),
      carbs: n(c[4]),
      fat: n(c[5]),
      fiber,
    });
    if (parsed.success) rows.push({ ...parsed.data, nutritionistId: me.id, source: "importado" });
    else errors.push(i + 1);
  }
  if (rows.length) {
    db.transaction((tx) => {
      for (let i = 0; i < rows.length; i += 500) tx.insert(schema.foods).values(rows.slice(i, i + 500)).run();
    });
  }
  revalidatePath("/alimentos");
  const skipped = errors.length
    ? ` ${errors.length} filas no válidas (por ejemplo, línea ${errors.slice(0, 5).join(", ")}).`
    : "";
  return { ok: `Importados ${rows.length} alimentos.${skipped}` };
}

// ---------- Planes de comida ----------

export async function createPlanAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireNutritionist();
  const patientId = Number(fd.get("patientId"));
  if (!getOwnedPatient(me.id, patientId)) return { error: "Paciente no encontrado" };
  const title = str(fd.get("title")) ?? "Plan de alimentación";
  const targetKcal = numOrNull(fd.get("targetKcal"));
  if (targetKcal !== null && !(targetKcal >= 800 && targetKcal <= 6000)) {
    return { error: "El objetivo calórico debe estar entre 800 y 6000 kcal" };
  }
  const plan = db.insert(schema.mealPlans).values({ patientId, title, targetKcal }).returning().get();
  revalidatePath(`/pacientes/${patientId}`);
  redirect(`/pacientes/${patientId}/planes/${plan.id}`);
}

function ownedPlan(nutritionistId: number, planId: number) {
  const plan = db.select().from(schema.mealPlans).where(eq(schema.mealPlans.id, planId)).get();
  if (!plan || !getOwnedPatient(nutritionistId, plan.patientId)) return null;
  return plan;
}

export async function addPlanItemAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireNutritionist();
  const plan = ownedPlan(me.id, Number(fd.get("planId")));
  if (!plan) return { error: "Plan no encontrado" };
  const mealType = String(fd.get("mealType"));
  if (!MEAL_TYPES.some((m) => m.id === mealType)) return { error: "Comida no válida" };
  const foodId = Number(fd.get("foodId"));
  const grams = numOrNull(fd.get("grams"));
  if (!(grams !== null && grams > 0 && grams <= 2000)) return { error: "Cantidad no válida (1 a 2000 g)" };
  const food = db
    .select()
    .from(schema.foods)
    .where(
      and(
        eq(schema.foods.id, foodId),
        or(isNull(schema.foods.nutritionistId), eq(schema.foods.nutritionistId, me.id)),
      ),
    )
    .get();
  if (!food) return { error: "Elige un alimento de la lista" };
  db.insert(schema.mealPlanItems).values({ planId: plan.id, mealType, foodId, grams }).run();
  revalidatePath(`/pacientes/${plan.patientId}/planes/${plan.id}`);
  return { ok: `${food.name} añadido` };
}

export async function removePlanItemAction(fd: FormData) {
  const me = await requireNutritionist();
  const plan = ownedPlan(me.id, Number(fd.get("planId")));
  if (!plan) return;
  db.delete(schema.mealPlanItems)
    .where(and(eq(schema.mealPlanItems.id, Number(fd.get("itemId"))), eq(schema.mealPlanItems.planId, plan.id)))
    .run();
  revalidatePath(`/pacientes/${plan.patientId}/planes/${plan.id}`);
}

export async function updatePlanAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireNutritionist();
  const plan = ownedPlan(me.id, Number(fd.get("planId")));
  if (!plan) return { error: "Plan no encontrado" };
  const targetKcal = numOrNull(fd.get("targetKcal"));
  if (targetKcal !== null && !(targetKcal >= 800 && targetKcal <= 6000)) {
    return { error: "El objetivo calórico debe estar entre 800 y 6000 kcal" };
  }
  db.update(schema.mealPlans)
    .set({ title: str(fd.get("title")) ?? plan.title, targetKcal, notes: str(fd.get("notes")) })
    .where(eq(schema.mealPlans.id, plan.id))
    .run();
  revalidatePath(`/pacientes/${plan.patientId}/planes/${plan.id}`);
  return { ok: "Plan guardado" };
}

/** Marca el plan como el activo (el que ve el cliente en la app); desactiva los demás. */
export async function activatePlanAction(fd: FormData) {
  const me = await requireNutritionist();
  const plan = ownedPlan(me.id, Number(fd.get("planId")));
  if (!plan) return;
  db.transaction((tx) => {
    tx.update(schema.mealPlans).set({ active: false }).where(eq(schema.mealPlans.patientId, plan.patientId)).run();
    tx.update(schema.mealPlans).set({ active: true }).where(eq(schema.mealPlans.id, plan.id)).run();
  });
  revalidatePath(`/pacientes/${plan.patientId}`);
  revalidatePath(`/pacientes/${plan.patientId}/planes/${plan.id}`);
}

export async function duplicatePlanAction(fd: FormData) {
  const me = await requireNutritionist();
  const plan = ownedPlan(me.id, Number(fd.get("planId")));
  if (!plan) return;
  const items = db.select().from(schema.mealPlanItems).where(eq(schema.mealPlanItems.planId, plan.id)).all();
  const copy = db.transaction((tx) => {
    const c = tx
      .insert(schema.mealPlans)
      .values({ patientId: plan.patientId, title: plan.title + " (copia)", targetKcal: plan.targetKcal, notes: plan.notes })
      .returning()
      .get();
    if (items.length)
      tx.insert(schema.mealPlanItems)
        .values(items.map((i) => ({ planId: c.id, mealType: i.mealType, foodId: i.foodId, grams: i.grams })))
        .run();
    return c;
  });
  redirect(`/pacientes/${plan.patientId}/planes/${copy.id}`);
}

// ---------- Agenda ----------

export async function createAppointmentAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireNutritionist();
  const patientId = Number(fd.get("patientId"));
  if (!getOwnedPatient(me.id, patientId)) return { error: "Elige un paciente" };
  const date = str(fd.get("date"));
  const time = str(fd.get("time"));
  if (!date || !time) return { error: "Indica fecha y hora" };
  const starts = new Date(`${date}T${time}`);
  if (Number.isNaN(starts.getTime())) return { error: "Fecha u hora no válida" };
  const durationMin = numOrNull(fd.get("durationMin")) ?? 45;
  if (!(durationMin >= 10 && durationMin <= 240)) return { error: "La duración debe estar entre 10 y 240 minutos" };
  const kind = fd.get("kind") === "online" ? "online" : "presencial";
  db.insert(schema.appointments)
    .values({
      nutritionistId: me.id,
      patientId,
      startsAt: starts.toISOString(),
      durationMin,
      kind,
      notes: str(fd.get("notes")),
    })
    .run();
  revalidatePath("/agenda");
  revalidatePath("/panel");
  return { ok: "Cita creada" };
}

export async function setAppointmentStatusAction(fd: FormData) {
  const me = await requireNutritionist();
  const status = String(fd.get("status"));
  if (!["programada", "realizada", "cancelada"].includes(status)) return;
  db.update(schema.appointments)
    .set({ status: status as "programada" | "realizada" | "cancelada" })
    .where(and(eq(schema.appointments.id, Number(fd.get("id"))), eq(schema.appointments.nutritionistId, me.id)))
    .run();
  revalidatePath("/agenda");
  revalidatePath("/panel");
}

// ---------- Mensajes ----------

export async function sendMessageAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireNutritionist();
  const patientId = Number(fd.get("patientId"));
  if (!getOwnedPatient(me.id, patientId)) return { error: "Paciente no encontrado" };
  const content = str(fd.get("content"));
  if (!content) return { error: "El mensaje está vacío" };
  if (content.length > 4000) return { error: "El mensaje es demasiado largo" };
  db.insert(schema.messages).values({ patientId, sender: "nutritionist", content }).run();
  revalidatePath(`/pacientes/${patientId}`);
  revalidatePath("/mensajes");
  return { ok: "Enviado" };
}
