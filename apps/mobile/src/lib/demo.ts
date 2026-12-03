// Modo demostración: la app funciona sin servidor, con datos de ejemplo en memoria.
// Solo se activa al exportar con EXPO_PUBLIC_DEMO=1 (enlace de prueba). Los datos se
// cargan desde window.__NUTRI_DEMO__ (una copia de lo que devuelve el servidor real).
import { ApiError } from "./api";

export const DEMO = process.env.EXPO_PUBLIC_DEMO === "1";
export const DEMO_EMAIL = "cliente@nutriapp.es";
export const DEMO_PASSWORD = "demo1234";
export const DEMO_CODE = "DEMO2345";

interface Snapshot {
  takenAt: string;
  me: Record<string, unknown> & { questionnaireDone: boolean };
  plan: unknown;
  measurements: { id: number; date: string; weightKg: number | null; bodyFatPct: number | null; waistCm: number | null; source: string }[];
  messages: { id: number; sender: string; content: string; createdAt: string }[];
  appointments: { id: number; startsAt: string; durationMin: number; kind: string; status: string; videoUrl: string | null }[];
  questionnaire: { questions: { id: string; label: string }[]; consentText: string; answers: Record<string, string> | null };
  labs: unknown[];
}

interface State extends Snapshot {
  logs: { id: number; date: string; kind: string; mealType: string | null; value: number | null; note: string | null }[];
  nextId: number;
}

let state: State | null = null;

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function load(): State {
  if (state) return state;
  const snap = (globalThis as { __NUTRI_DEMO__?: Snapshot }).__NUTRI_DEMO__;
  if (!snap) throw new ApiError("Faltan los datos de la demostración", 500);
  const copy: Snapshot = JSON.parse(JSON.stringify(snap));
  // Las citas y los mensajes se mueven para que sigan siendo "próximos" y "recientes".
  const shift = Date.now() - new Date(copy.takenAt).getTime();
  const move = (iso: string) => new Date(new Date(iso).getTime() + shift).toISOString();
  copy.appointments = copy.appointments.map((a) => ({ ...a, startsAt: move(a.startsAt) }));
  copy.messages = copy.messages.map((m) => ({ ...m, createdAt: move(m.createdAt) }));
  state = { ...copy, logs: [], nextId: 100000 };
  return state;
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

  if (route === "POST /login") {
    const email = String(b.email ?? "").trim().toLowerCase();
    if (email !== DEMO_EMAIL || b.password !== DEMO_PASSWORD) {
      throw new ApiError(`En la demostración entra con ${DEMO_EMAIL} y la contraseña ${DEMO_PASSWORD}`, 401);
    }
    return ok({ token: "demo", name: s.me.name });
  }
  if (route === "POST /register") {
    if (String(b.code ?? "").trim().toUpperCase() !== DEMO_CODE) throw new ApiError(`En la demostración usa el código ${DEMO_CODE}`, 404);
    if (String(b.password ?? "").length < 8) throw new ApiError("La contraseña debe tener al menos 8 caracteres", 400);
    return ok({ token: "demo", name: s.me.name });
  }
  if (opts.token !== "demo") throw new ApiError("Sesión caducada", 401);

  switch (route) {
    case "GET /me":
      return ok(s.me);
    case "GET /plan":
      return ok(s.plan);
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
      return ok({ appointments: s.appointments });
    case "GET /questionnaire":
      return ok(s.questionnaire);
    case "POST /questionnaire": {
      if (b.consent !== true) throw new ApiError("Debes aceptar el consentimiento de tratamiento de datos", 400);
      s.questionnaire.answers = (b.answers ?? {}) as Record<string, string>;
      s.me.questionnaireDone = true;
      return ok({ ok: true });
    }
    case "GET /labs":
      return ok({ labs: s.labs });
  }
  throw new ApiError("No disponible en la demostración", 404);
}
