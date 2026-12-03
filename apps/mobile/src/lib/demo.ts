// Modo demostración: la app funciona sin servidor y empieza desde cero. El cliente rellena sus
// datos y con ellos se calculan sus calorías, su plan, la lista de la compra y su progreso,
// con las mismas fórmulas que usa el servidor. Solo se activa al exportar con EXPO_PUBLIC_DEMO=1.
// La base de alimentos y las preguntas llegan en window.__NUTRI_DEMO__; nada se guarda.
import {
  DIET_RESTRICTIONS,
  GOALS,
  generatePlan,
  planView,
  profileEnergy,
  validateProfile,
  type GenFood,
  type Profile,
} from "@nutriapp/core";
import { ApiError } from "./api";

export const DEMO = process.env.EXPO_PUBLIC_DEMO === "1";
export const DEMO_EMAIL = "demo@nutriapp.es";
export const DEMO_PASSWORD = "demo1234";

interface DemoData {
  foods: GenFood[];
  questions: { id: string; label: string }[];
  consentText: string;
}

interface Row {
  id: number;
}

interface State {
  data: DemoData;
  name: string;
  profile: Profile | null;
  answers: Record<string, string> | null;
  plan: { title: string; notes: string; targetKcal: number; items: { id: number; mealType: string; grams: number; food: GenFood }[] } | null;
  measurements: (Row & { date: string; weightKg: number | null; bodyFatPct: null; waistCm: null; source: string })[];
  logs: (Row & { date: string; kind: string; mealType: string | null; value: number | null; note: string | null })[];
  messages: (Row & { sender: string; content: string; createdAt: string })[];
  nextId: number;
}

let state: State | null = null;

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function load(): State {
  if (state) return state;
  const data = (globalThis as { __NUTRI_DEMO__?: DemoData }).__NUTRI_DEMO__;
  if (!data) throw new ApiError("Faltan los datos de la demostración", 500);
  state = { data, name: "", profile: null, answers: null, plan: null, measurements: [], logs: [], messages: [], nextId: 1 };
  return state;
}

function lastWeight(s: State): number | null {
  for (let i = s.measurements.length - 1; i >= 0; i--) {
    const w = s.measurements[i].weightKg;
    if (w !== null) return w;
  }
  return null;
}

function energy(s: State) {
  if (!s.profile) return null;
  const e = profileEnergy({ ...s.profile, weightKg: lastWeight(s) ?? s.profile.weightKg });
  return { ...e, goal: GOALS[s.profile.goal].label };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function demoRequest<T>(path: string, opts: { method?: "GET" | "POST"; body?: unknown; token?: string | null }): Promise<T> {
  await wait(150);
  const s = load();
  const method = opts.method ?? "GET";
  const url = new URL(path, "http://demo");
  const b = (opts.body ?? {}) as Record<string, unknown>;
  const route = `${method} ${url.pathname.replace(/^\/api\/mobile/, "")}`;
  // Copia nueva en cada respuesta, como haría el servidor (React necesita objetos nuevos para refrescar).
  const ok = <R>(v: R) => JSON.parse(JSON.stringify(v)) as T;

  if (route === "POST /login" || route === "POST /register") {
    if (String(b.password ?? "").length < 8) throw new ApiError("La contraseña debe tener al menos 8 caracteres", 400);
    return ok({ token: "demo", name: s.name });
  }
  if (opts.token !== "demo") throw new ApiError("Sesión caducada", 401);

  switch (route) {
    case "GET /me":
      return ok({
        name: s.name,
        email: DEMO_EMAIL,
        nutritionist: null,
        heightCm: s.profile?.heightCm ?? null,
        goal: s.profile ? GOALS[s.profile.goal].label : null,
        questionnaireDone: s.profile !== null,
        energy: energy(s),
      });
    case "GET /plan": {
      if (!s.plan) return ok({ plan: null });
      const { items, ...plan } = s.plan;
      return ok({ plan: { id: 1, ...plan }, ...planView(items, s.data.foods) });
    }
    case "GET /measurements":
      return ok({ measurements: s.measurements });
    case "POST /measurements": {
      const weightKg = Number(b.weightKg);
      if (!(weightKg > 20 && weightKg < 400)) throw new ApiError("Peso no válido", 400);
      const m = { id: s.nextId++, date: todayISO(), weightKg, bodyFatPct: null, waistCm: null, source: "paciente" };
      s.measurements.push(m);
      return ok({ measurement: m });
    }
    case "GET /logs": {
      const date = url.searchParams.get("date") ?? todayISO();
      return ok({ date, logs: s.logs.filter((l) => l.date === date) });
    }
    case "POST /logs": {
      const kind = String(b.kind ?? "");
      const date = typeof b.date === "string" ? b.date : todayISO();
      if (kind === "agua") {
        const value = Number(b.value);
        if (!(value > 0 && value <= 3000)) throw new ApiError("Cantidad de agua no válida", 400);
        const log = { id: s.nextId++, date, kind, mealType: null, value, note: null };
        s.logs.push(log);
        return ok({ log });
      }
      const note = typeof b.note === "string" ? b.note.trim() : "";
      if (!note) throw new ApiError("Escribe una descripción (máximo 1000 caracteres)", 400);
      const log = { id: s.nextId++, date, kind, mealType: kind === "comida" ? String(b.mealType ?? "") || null : null, value: null, note };
      s.logs.push(log);
      return ok({ log });
    }
    case "GET /messages":
      return ok({ messages: s.messages });
    case "POST /messages": {
      const content = typeof b.content === "string" ? b.content.trim() : "";
      if (!content) throw new ApiError("El mensaje está vacío", 400);
      const message = { id: s.nextId++, sender: "client", content, createdAt: new Date().toISOString() };
      s.messages.push(message);
      // Respuesta automática para que se vea cómo llega un mensaje de la nutricionista.
      setTimeout(() => {
        s.messages.push({
          id: s.nextId++,
          sender: "nutritionist",
          content: "¡Recibido! (Esto es una demostración: en la app real te responde tu nutricionista.)",
          createdAt: new Date().toISOString(),
        });
      }, 4000);
      return ok({ message });
    }
    case "GET /appointments":
      return ok({ appointments: [] });
    case "GET /questionnaire":
      return ok({
        questions: s.data.questions,
        consentText: s.data.consentText,
        answers: s.answers,
        profile: { sex: null, birthDate: "", heightCm: null, weightKg: null, activityLevel: "", goal: null, allergies: "" },
      });
    case "POST /questionnaire": {
      if (b.consent !== true) throw new ApiError("Debes aceptar el consentimiento de tratamiento de datos", 400);
      const checked = validateProfile(b.profile);
      if ("error" in checked) throw new ApiError(checked.error, 400);
      const p = checked.profile;
      const e = profileEnergy(p);
      const generated = generatePlan(e.targetKcal, s.data.foods, { restrictions: p.restrictions });
      if (generated.length === 0) throw new ApiError("No hay alimentos suficientes con esas restricciones", 400);
      const byId = new Map(s.data.foods.map((f) => [f.id, f]));
      s.name = typeof b.name === "string" && b.name.trim() ? b.name.trim().slice(0, 60) : "Cliente";
      s.profile = p;
      s.answers = (b.answers ?? {}) as Record<string, string>;
      s.measurements = [{ id: s.nextId++, date: todayISO(), weightKg: p.weightKg, bodyFatPct: null, waistCm: null, source: "paciente" }];
      const diet = p.restrictions.map((r) => DIET_RESTRICTIONS[r].label.toLowerCase()).join(", ");
      s.plan = {
        title: "Tu plan inicial",
        targetKcal: e.targetKcal,
        notes:
          `Calculado con tus datos para ${GOALS[p.goal].label.toLowerCase()}${diet ? ` (${diet})` : ""}. ` +
          (p.allergies ? `Revisa que nada lleve: ${p.allergies}. ` : "") +
          "Toca «Cambiar por…» en cualquier alimento para ver alternativas con las mismas calorías.",
        items: generated.map((g) => ({ id: s.nextId++, mealType: g.mealType, grams: g.grams, food: byId.get(g.foodId)! })),
      };
      s.messages = [
        {
          id: s.nextId++,
          sender: "nutritionist",
          content: `¡Hola, ${s.name}! Ya tienes tu plan de ${e.targetKcal} kcal al día. Escríbeme por aquí cualquier duda.`,
          createdAt: new Date().toISOString(),
        },
      ];
      return ok({ ok: true, energy: e, planCreated: true });
    }
    case "GET /labs":
      return ok({ labs: [] });
  }
  throw new ApiError("No disponible en la demostración", 404);
}
