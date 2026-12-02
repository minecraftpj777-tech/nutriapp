import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { createToken, verifyPassword } from "@/lib/auth";
import { error, json, options, readJson } from "@/lib/api";

export const OPTIONS = options;

export async function POST(req: Request) {
  const b = await readJson(req);
  const email = String(b?.email ?? "").trim().toLowerCase();
  const password = String(b?.password ?? "");
  const user = db.select().from(schema.users).where(eq(schema.users.email, email)).get();
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return error("Email o contraseña incorrectos", 401);
  }
  if (user.role !== "client") return error("Esta cuenta es de nutricionista. Entra desde el panel web.", 403);
  return json({ token: await createToken(user.id, "client"), name: user.name });
}
