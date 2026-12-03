import type { Nutrients, ShoppingItem } from "@nutriapp/core";

import { Platform } from "react-native";
import { DEMO, demoRequest } from "./demo";

// Dirección del servidor (panel web). En el móvil de pruebas usa la IP local del ordenador, p. ej. http://192.168.1.20:3000
// En la versión web servida por el propio panel (/app) se usa el mismo dominio.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? (Platform.OS === "web" ? "" : "http://localhost:3000")).replace(/\/$/, "");

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function request<T>(path: string, opts: { method?: "GET" | "POST"; body?: unknown; token?: string | null } = {}): Promise<T> {
  if (DEMO) return demoRequest<T>(path, opts);
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method: opts.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
      },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch {
    throw new ApiError("No se puede conectar con el servidor. Revisa tu conexión.", 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError((data && data.error) || "Ha ocurrido un error", res.status);
  return data as T;
}

export interface Me {
  name: string;
  email: string;
  nutritionist: string | null;
  heightCm: number | null;
  goal: string | null;
  questionnaireDone: boolean;
  energy: { restingKcal: number; totalKcal: number; targetKcal: number; goal: string | null } | null;
}

export interface PlanResponse {
  plan: { id: number; title: string; notes: string | null; targetKcal: number | null } | null;
  day?: Nutrients;
  meals?: {
    id: string;
    label: string;
    totals: Nutrients | null;
    items: { id: number; name: string; grams: number; nutrients: Nutrients; swaps: { foodId: number; name: string; grams: number }[] }[];
  }[];
  shopping?: ShoppingItem[];
}

export interface Measurement {
  id: number;
  date: string;
  weightKg: number | null;
  bodyFatPct: number | null;
  waistCm: number | null;
  source: "consulta" | "paciente";
}

export interface Log {
  id: number;
  date: string;
  kind: "agua" | "comida" | "habito";
  mealType: string | null;
  value: number | null;
  note: string | null;
}

export interface Message {
  id: number;
  sender: "nutritionist" | "client";
  content: string;
  createdAt: string;
}

export interface Appointment {
  id: number;
  startsAt: string;
  durationMin: number;
  kind: "presencial" | "online";
  status: string;
  videoUrl: string | null;
}

export interface LabSummary {
  id: string;
  label: string;
  unit: string;
  range: string;
  last: { date: string; value: number; flag: "bajo" | "normal" | "alto" };
  history: { date: string; value: number }[];
}

export interface QuestionnaireResponse {
  questions: { id: string; label: string }[];
  consentText: string;
  answers: Record<string, string> | null;
  profile: {
    sex: "hombre" | "mujer" | null;
    birthDate: string;
    heightCm: number | null;
    weightKg: number | null;
    activityLevel: string;
    goal: string | null;
    allergies: string;
  };
}
