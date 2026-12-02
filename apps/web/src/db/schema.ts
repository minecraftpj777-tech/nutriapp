import { sql } from "drizzle-orm";
import { integer, real, sqliteTable, text, index } from "drizzle-orm/sqlite-core";

const createdAt = () =>
  text("created_at")
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`);

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull(),
  role: text("role", { enum: ["nutritionist", "client"] }).notNull(),
  // Datos fiscales del nutricionista para las facturas
  businessName: text("business_name"),
  taxId: text("tax_id"),
  address: text("address"),
  vatPct: real("vat_pct").notNull().default(0),
  invoiceNote: text("invoice_note"),
  createdAt: createdAt(),
});

export const patients = sqliteTable(
  "patients",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    nutritionistId: integer("nutritionist_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    inviteCode: text("invite_code").notNull().unique(),
    name: text("name").notNull(),
    email: text("email"),
    phone: text("phone"),
    birthDate: text("birth_date"),
    sex: text("sex", { enum: ["hombre", "mujer"] }),
    heightCm: real("height_cm"),
    activityLevel: text("activity_level").notNull().default("ligero"),
    goal: text("goal"),
    allergies: text("allergies"),
    clinicalHistory: text("clinical_history"),
    medication: text("medication"),
    archived: integer("archived", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("patients_nutritionist_idx").on(t.nutritionistId)],
);

export const measurements = sqliteTable(
  "measurements",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    patientId: integer("patient_id")
      .notNull()
      .references(() => patients.id, { onDelete: "cascade" }),
    date: text("date").notNull(),
    weightKg: real("weight_kg"),
    bodyFatPct: real("body_fat_pct"),
    muscleKg: real("muscle_kg"),
    waistCm: real("waist_cm"),
    hipCm: real("hip_cm"),
    notes: text("notes"),
    source: text("source", { enum: ["consulta", "paciente"] }).notNull().default("consulta"),
    createdAt: createdAt(),
  },
  (t) => [index("measurements_patient_idx").on(t.patientId, t.date)],
);

export const consultationNotes = sqliteTable("consultation_notes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  patientId: integer("patient_id")
    .notNull()
    .references(() => patients.id, { onDelete: "cascade" }),
  date: text("date").notNull(),
  content: text("content").notNull(),
  createdAt: createdAt(),
});

export const foods = sqliteTable(
  "foods",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    // null = alimento de la base común; si no, alimento propio de ese nutricionista
    nutritionistId: integer("nutritionist_id").references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    category: text("category").notNull().default("Otros"),
    kcal: real("kcal").notNull(),
    protein: real("protein").notNull(),
    carbs: real("carbs").notNull(),
    fat: real("fat").notNull(),
    fiber: real("fiber"),
    source: text("source").notNull().default("propio"),
    createdAt: createdAt(),
  },
  (t) => [index("foods_name_idx").on(t.name)],
);

export const mealPlans = sqliteTable("meal_plans", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  patientId: integer("patient_id")
    .notNull()
    .references(() => patients.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  targetKcal: real("target_kcal"),
  notes: text("notes"),
  active: integer("active", { mode: "boolean" }).notNull().default(false),
  createdAt: createdAt(),
});

export const mealPlanItems = sqliteTable("meal_plan_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  planId: integer("plan_id")
    .notNull()
    .references(() => mealPlans.id, { onDelete: "cascade" }),
  mealType: text("meal_type").notNull(),
  foodId: integer("food_id")
    .notNull()
    .references(() => foods.id, { onDelete: "restrict" }),
  grams: real("grams").notNull(),
});

export const appointments = sqliteTable(
  "appointments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    nutritionistId: integer("nutritionist_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    patientId: integer("patient_id")
      .notNull()
      .references(() => patients.id, { onDelete: "cascade" }),
    startsAt: text("starts_at").notNull(),
    durationMin: integer("duration_min").notNull().default(45),
    kind: text("kind", { enum: ["presencial", "online"] }).notNull().default("presencial"),
    status: text("status", { enum: ["programada", "realizada", "cancelada"] })
      .notNull()
      .default("programada"),
    notes: text("notes"),
    videoUrl: text("video_url"),
    createdAt: createdAt(),
  },
  (t) => [index("appointments_nutritionist_idx").on(t.nutritionistId, t.startsAt)],
);

export const messages = sqliteTable(
  "messages",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    patientId: integer("patient_id")
      .notNull()
      .references(() => patients.id, { onDelete: "cascade" }),
    sender: text("sender", { enum: ["nutritionist", "client"] }).notNull(),
    content: text("content").notNull(),
    readAt: text("read_at"),
    createdAt: createdAt(),
  },
  (t) => [index("messages_patient_idx").on(t.patientId, t.createdAt)],
);

export const questionnaires = sqliteTable("questionnaires", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  patientId: integer("patient_id")
    .notNull()
    .unique()
    .references(() => patients.id, { onDelete: "cascade" }),
  answers: text("answers", { mode: "json" }).$type<Record<string, string>>().notNull(),
  consentAt: text("consent_at").notNull(),
  submittedAt: text("submitted_at").notNull(),
});

export const clientLogs = sqliteTable(
  "client_logs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    patientId: integer("patient_id")
      .notNull()
      .references(() => patients.id, { onDelete: "cascade" }),
    date: text("date").notNull(),
    kind: text("kind", { enum: ["agua", "comida", "habito"] }).notNull(),
    mealType: text("meal_type"),
    value: real("value"),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [index("client_logs_patient_idx").on(t.patientId, t.date)],
);

export const labResults = sqliteTable(
  "lab_results",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    patientId: integer("patient_id")
      .notNull()
      .references(() => patients.id, { onDelete: "cascade" }),
    date: text("date").notNull(),
    marker: text("marker").notNull(),
    value: real("value").notNull(),
    notes: text("notes"),
    createdAt: createdAt(),
  },
  (t) => [index("lab_results_patient_idx").on(t.patientId, t.marker, t.date)],
);

export const payments = sqliteTable(
  "payments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    nutritionistId: integer("nutritionist_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    patientId: integer("patient_id")
      .notNull()
      .references(() => patients.id, { onDelete: "restrict" }),
    date: text("date").notNull(),
    concept: text("concept").notNull(),
    // Importes en céntimos para evitar errores de redondeo
    baseCents: integer("base_cents").notNull(),
    vatPct: real("vat_pct").notNull().default(0),
    totalCents: integer("total_cents").notNull(),
    method: text("method", { enum: ["efectivo", "tarjeta", "transferencia", "bizum"] }).notNull(),
    sessions: integer("sessions").notNull().default(1),
    invoiceNumber: text("invoice_number").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("payments_nutritionist_idx").on(t.nutritionistId, t.date)],
);
