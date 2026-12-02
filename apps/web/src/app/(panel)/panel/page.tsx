import Link from "next/link";
import { and, asc, count, eq, gte, isNull, lt } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireNutritionist } from "@/lib/auth";
import { PageHeader } from "@/components/PageHeader";
import { formatDateTime } from "@/lib/utils";

export default async function Dashboard() {
  const me = await requireNutritionist();
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(start.getTime() + 7 * 24 * 3600 * 1000);

  const [{ n: activePatients }] = db
    .select({ n: count() })
    .from(schema.patients)
    .where(and(eq(schema.patients.nutritionistId, me.id), eq(schema.patients.archived, false)))
    .all();

  const upcoming = db
    .select({ a: schema.appointments, p: schema.patients })
    .from(schema.appointments)
    .innerJoin(schema.patients, eq(schema.patients.id, schema.appointments.patientId))
    .where(
      and(
        eq(schema.appointments.nutritionistId, me.id),
        eq(schema.appointments.status, "programada"),
        gte(schema.appointments.startsAt, start.toISOString()),
        lt(schema.appointments.startsAt, end.toISOString()),
      ),
    )
    .orderBy(asc(schema.appointments.startsAt))
    .all();

  const unread = db
    .select({ patientId: schema.patients.id, name: schema.patients.name, n: count() })
    .from(schema.messages)
    .innerJoin(schema.patients, eq(schema.patients.id, schema.messages.patientId))
    .where(
      and(
        eq(schema.patients.nutritionistId, me.id),
        eq(schema.messages.sender, "client"),
        isNull(schema.messages.readAt),
      ),
    )
    .groupBy(schema.patients.id)
    .all();

  return (
    <>
      <PageHeader title={`Hola, ${me.name.split(" ")[0]}`} subtitle="Resumen de tu consulta" />
      <div className="grid gap-4 md:grid-cols-3">
        <div className="card">
          <p className="text-sm text-slate-500">Pacientes activos</p>
          <p className="mt-1 text-3xl font-semibold">{activePatients}</p>
          <Link className="btn-link mt-2 inline-block" href="/pacientes">Ver pacientes</Link>
        </div>
        <div className="card">
          <p className="text-sm text-slate-500">Citas en los próximos 7 días</p>
          <p className="mt-1 text-3xl font-semibold">{upcoming.length}</p>
          <Link className="btn-link mt-2 inline-block" href="/agenda">Ver agenda</Link>
        </div>
        <div className="card">
          <p className="text-sm text-slate-500">Mensajes sin leer</p>
          <p className="mt-1 text-3xl font-semibold">{unread.reduce((s, u) => s + u.n, 0)}</p>
          <Link className="btn-link mt-2 inline-block" href="/mensajes">Ver mensajes</Link>
        </div>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="card">
          <h2 className="mb-3 font-semibold">Próximas citas</h2>
          {upcoming.length === 0 ? (
            <p className="text-sm text-slate-500">No tienes citas esta semana.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {upcoming.map(({ a, p }) => (
                <li key={a.id} className="flex justify-between py-2">
                  <Link className="btn-link" href={`/pacientes/${p.id}`}>{p.name}</Link>
                  <span className="text-slate-600">
                    {formatDateTime(a.startsAt)} ·{" "}
                    {a.kind === "online" && a.videoUrl ? (
                      <a className="btn-link" href={a.videoUrl} target="_blank" rel="noopener noreferrer">vídeo</a>
                    ) : (
                      a.kind
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card">
          <h2 className="mb-3 font-semibold">Mensajes pendientes</h2>
          {unread.length === 0 ? (
            <p className="text-sm text-slate-500">Estás al día.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {unread.map((u) => (
                <li key={u.patientId} className="flex justify-between py-2">
                  <Link className="btn-link" href={`/pacientes/${u.patientId}?tab=chat`}>{u.name}</Link>
                  <span className="rounded-full bg-brand-100 px-2 text-brand-700">{u.n}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
