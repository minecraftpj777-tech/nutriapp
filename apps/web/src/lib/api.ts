import "server-only";
import { NextResponse } from "next/server";
import { getClientFromRequest, type ClientContext } from "./auth";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: CORS });
}

export function error(message: string, status = 400) {
  return json({ error: message }, status);
}

export function options() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await req.json();
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Envuelve un handler que necesita un cliente autenticado (token Bearer). */
export function withClient(handler: (req: Request, ctx: ClientContext) => Promise<Response> | Response) {
  return async (req: Request) => {
    const ctx = await getClientFromRequest(req);
    if (!ctx) return error("Sesión no válida. Vuelve a entrar.", 401);
    return handler(req, ctx);
  };
}

export const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(s).getTime());
