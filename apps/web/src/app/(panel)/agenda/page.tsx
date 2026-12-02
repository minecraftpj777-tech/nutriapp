import Link from "next/link";
import { and, asc, desc, eq, gte, lt } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireNutritionist } from "@/lib/auth";
import { createAppointmentAction, setAppointmentStatusAction } from "@/lib/actions";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/Field";
import { PageHeader } from "@/components/PageHeader";
import { formatDateTime, todayISO } from "@/lib/utils";

type Row = { a: typeof schema.appointments.$inferSelect; p: typeof schema.patients.$inferSelect };

function List({ rows, empty }: { rows: Row[]; empty: string }) {
  return (
    <div className="card p-0">
      <table className="table">
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Paciente</th>
            <th>Tipo</th>
            <th>Duración</th>
            <th>Estado</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ a, p }) => (
            <tr key={a.id} className={a.status === "cancelada" ? "text-slate-400 line-through" : ""}>
              <td>{formatDateTime(a.startsAt)}</td>
              <td>
                <Link className="btn-link" href={`/pacientes/${p.id}`}>{p.name}</Link>
              </td>
              <td>
                {a.kind === "online" ? (
                  a.videoUrl ? (
                    <a className="btn-link" href={a.videoUrl} target="_blank" rel="noopener noreferrer">Online · abrir vídeo</a>
                  ) : (
                    "Online"
                  )
                ) : (
                  "Presencial"
                )}
              </td>
              <td>{a.durationMin} min</td>
              <td>{a.status}</td>
              <td className="space-x-2 whitespace-nowrap">
                {a.status === "programada" &&
                  (["realizada", "cancelada"] as const).map((s) => (
                    <form key={s} action={setAppointmentStatusAction} className="inline">
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="status" value={s} />
                      <button className="text-xs text-brand-700 hover:underline">
                        {s === "realizada" ? "Marcar realizada" : "Cancelar"}
                      </button>
                    </form>
                  ))}
              </td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={6} className="text-slate-500">{empty}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export default async function AgendaPage() {
  const me = await requireNutritionist();
  const nowIso = new Date(new Date().setHours(0, 0, 0, 0)).toISOString();
  const upcoming = db
    .select({ a: schema.appointments, p: schema.patients })
    .from(schema.appointments)
    .innerJoin(schema.patients, eq(schema.patients.id, schema.appointments.patientId))
    .where(and(eq(schema.appointments.nutritionistId, me.id), gte(schema.appointments.startsAt, nowIso)))
    .orderBy(asc(schema.appointments.startsAt))
    .all();
  const past = db
    .select({ a: schema.appointments, p: schema.patients })
    .from(schema.appointments)
    .innerJoin(schema.patients, eq(schema.patients.id, schema.appointments.patientId))
    .where(and(eq(schema.appointments.nutritionistId, me.id), lt(schema.appointments.startsAt, nowIso)))
    .orderBy(desc(schema.appointments.startsAt))
    .limit(30)
    .all();
  const patients = db
    .select({ id: schema.patients.id, name: schema.patients.name })
    .from(schema.patients)
    .where(and(eq(schema.patients.nutritionistId, me.id), eq(schema.patients.archived, false)))
    .orderBy(asc(schema.patients.name))
    .all();

  return (
    <>
      <PageHeader title="Agenda" />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section>
            <h2 className="mb-2 font-semibold">Próximas</h2>
            <List rows={upcoming} empty="No hay citas próximas." />
          </section>
          <section>
            <h2 className="mb-2 font-semibold">Anteriores</h2>
            <List rows={past} empty="Sin citas anteriores." />
          </section>
        </div>
        <div className="card h-fit">
          <h2 className="mb-3 font-semibold">Nueva cita</h2>
          {patients.length === 0 ? (
            <p className="text-sm text-slate-500">Primero crea un paciente.</p>
          ) : (
            <ActionForm action={createAppointmentAction} resetOnOk className="space-y-3">
              <label>
                <span className="label">Paciente</span>
                <select className="input" name="patientId" required>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Fecha" name="date" type="date" defaultValue={todayISO()} required />
                <Field label="Hora" name="time" type="time" defaultValue="10:00" required />
                <Field label="Duración (min)" name="durationMin" type="number" defaultValue={45} />
                <label>
                  <span className="label">Tipo</span>
                  <select className="input" name="kind" defaultValue="presencial">
                    <option value="presencial">Presencial</option>
                    <option value="online">Online</option>
                  </select>
                </label>
              </div>
              <Field label="Enlace de videollamada (opcional)" name="videoUrl" placeholder="Si lo dejas vacío y es online, se crea uno" />
              <Field label="Notas" name="notes" />
            </ActionForm>
          )}
        </div>
      </div>
    </>
  );
}
