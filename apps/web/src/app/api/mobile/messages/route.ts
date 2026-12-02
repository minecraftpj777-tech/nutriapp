import { and, asc, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { error, json, options, readJson, withClient } from "@/lib/api";

export const OPTIONS = options;

export const GET = withClient((_req, { patient }) => {
  db.update(schema.messages)
    .set({ readAt: new Date().toISOString() })
    .where(
      and(eq(schema.messages.patientId, patient.id), eq(schema.messages.sender, "nutritionist"), isNull(schema.messages.readAt)),
    )
    .run();
  const msgs = db
    .select({ id: schema.messages.id, sender: schema.messages.sender, content: schema.messages.content, createdAt: schema.messages.createdAt })
    .from(schema.messages)
    .where(eq(schema.messages.patientId, patient.id))
    .orderBy(asc(schema.messages.createdAt), asc(schema.messages.id))
    .all();
  return json({ messages: msgs });
});

export const POST = withClient(async (req, { patient }) => {
  const b = await readJson(req);
  const content = typeof b?.content === "string" ? b.content.trim() : "";
  if (!content) return error("El mensaje está vacío");
  if (content.length > 4000) return error("El mensaje es demasiado largo");
  const m = db.insert(schema.messages).values({ patientId: patient.id, sender: "client", content }).returning().get();
  return json({ message: { id: m.id, sender: m.sender, content: m.content, createdAt: m.createdAt } }, 201);
});
