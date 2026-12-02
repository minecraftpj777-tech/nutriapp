import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";

const COOKIE = "nutri_session";
const MAX_AGE_S = 60 * 60 * 24 * 30;

function secret(): Uint8Array {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET debe tener al menos 32 caracteres en producción");
    }
    return new TextEncoder().encode("dev-only-secret-change-me-in-production-0000");
  }
  return new TextEncoder().encode(s);
}

export type Role = "nutritionist" | "client";
export interface SessionUser {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export const hashPassword = (pw: string) => bcrypt.hash(pw, 10);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

export async function createToken(userId: number, role: Role): Promise<string> {
  return new SignJWT({ role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_S}s`)
    .sign(secret());
}

async function userFromToken(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    const id = Number(payload.sub);
    if (!Number.isInteger(id)) return null;
    const u = db.select().from(schema.users).where(eq(schema.users.id, id)).get();
    if (!u) return null;
    return { id: u.id, name: u.name, email: u.email, role: u.role };
  } catch {
    return null;
  }
}

// ---- Panel web (cookie) ----

export async function startSession(userId: number, role: Role) {
  const token = await createToken(userId, role);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_S,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  return userFromToken((await cookies()).get(COOKIE)?.value);
}

/** Para páginas y acciones del panel: solo nutricionistas. */
export async function requireNutritionist(): Promise<SessionUser> {
  const u = await getSessionUser();
  if (!u || u.role !== "nutritionist") redirect("/login");
  return u;
}

/** Devuelve el paciente solo si pertenece al nutricionista; si no, null. */
export function getOwnedPatient(nutritionistId: number, patientId: number) {
  if (!Number.isInteger(patientId)) return null;
  return (
    db
      .select()
      .from(schema.patients)
      .where(and(eq(schema.patients.id, patientId), eq(schema.patients.nutritionistId, nutritionistId)))
      .get() ?? null
  );
}

// ---- App móvil (token Bearer) ----

export interface ClientContext {
  user: SessionUser;
  patient: typeof schema.patients.$inferSelect;
}

export async function getClientFromRequest(req: Request): Promise<ClientContext | null> {
  const h = req.headers.get("authorization");
  const token = h?.startsWith("Bearer ") ? h.slice(7) : undefined;
  const user = await userFromToken(token);
  if (!user || user.role !== "client") return null;
  const patient = db.select().from(schema.patients).where(eq(schema.patients.userId, user.id)).get();
  if (!patient) return null;
  return { user, patient };
}
