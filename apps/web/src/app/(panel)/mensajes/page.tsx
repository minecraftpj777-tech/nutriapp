import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireNutritionist } from "@/lib/auth";
import { PageHeader } from "@/components/PageHeader";
import { formatDateTime } from "@/lib/utils";

export default async function MessagesPage() {
  const me = await requireNutritionist();
  const rows = db
    .select({
      patientId: schema.patients.id,
      name: schema.patients.name,
      last: sql<string>`max(${schema.messages.createdAt})`,
      unread: sql<number>`sum(case when ${schema.messages.sender} = 'client' and ${schema.messages.readAt} is null then 1 else 0 end)`,
    })
    .from(schema.messages)
    .innerJoin(schema.patients, eq(schema.patients.id, schema.messages.patientId))
    .where(eq(schema.patients.nutritionistId, me.id))
    .groupBy(schema.patients.id)
    .orderBy(desc(sql`max(${schema.messages.createdAt})`))
    .all();
  return (
    <>
      <PageHeader title="Mensajes" subtitle="Conversaciones con tus clientes" />
      <div className="card max-w-2xl p-0">
        {rows.length === 0 ? (
          <p className="p-5 text-sm text-slate-500">
            Todavía no hay conversaciones. Puedes escribir a un paciente desde su ficha, pestaña Chat.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map((r) => (
              <li key={r.patientId}>
                <Link href={`/pacientes/${r.patientId}?tab=chat`} className="flex items-center justify-between px-5 py-3 hover:bg-slate-50">
                  <span className="font-medium">{r.name}</span>
                  <span className="flex items-center gap-3 text-xs text-slate-500">
                    {formatDateTime(r.last)}
                    {r.unread > 0 && <span className="rounded-full bg-brand-600 px-2 py-0.5 text-white">{r.unread}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
