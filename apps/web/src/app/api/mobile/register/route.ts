import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { createToken, hashPassword } from "@/lib/auth";
import { error, json, options, readJson } from "@/lib/api";

const body = z.object({
  code: z.string().trim().toUpperCase().length(8, "El código tiene 8 caracteres"),
  email: z.string().trim().toLowerCase().email("Email no válido"),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres"),
});

export const OPTIONS = options;

/** El cliente crea su cuenta con el código de invitación que le da su nutricionista. */
export async function POST(req: Request) {
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return error(parsed.error.issues[0].message);
  const { code, email, password } = parsed.data;
  const patient = db
    .select()
    .from(schema.patients)
    .where(and(eq(schema.patients.inviteCode, code), isNull(schema.patients.userId)))
    .get();
  if (!patient) return error("Código no válido o ya utilizado", 404);
  if (db.select().from(schema.users).where(eq(schema.users.email, email)).get()) {
    return error("Ya existe una cuenta con ese email", 409);
  }
  const passwordHash = await hashPassword(password);
  const user = db.transaction((tx) => {
    const u = tx.insert(schema.users).values({ email, passwordHash, name: patient.name, role: "client" }).returning().get();
    tx.update(schema.patients)
      .set({ userId: u.id, email: patient.email ?? email })
      .where(eq(schema.patients.id, patient.id))
      .run();
    return u;
  });
  return json({ token: await createToken(user.id, "client"), name: user.name }, 201);
}
