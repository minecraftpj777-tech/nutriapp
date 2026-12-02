import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import {
  ACTIVITY_LEVELS,
  LAB_MARKERS,
  formatEuros,
  labFlag,
  labRangeText,
  ageFromBirthDate,
  bmi,
  bmiCategory,
  energyNeeds,
  waistHipRatio,
  type ActivityLevel,
} from "@nutriapp/core";
import { db, schema } from "@/db";
import { getOwnedPatient, requireNutritionist } from "@/lib/auth";
import {
  addLabAction,
  createPaymentAction,
  deleteLabAction,
  addMeasurementAction,
  addNoteAction,
  archivePatientAction,
  createPlanAction,
  deleteMeasurementAction,
  sendMessageAction,
  updatePatientAction,
} from "@/lib/actions";
import { ActionForm } from "@/components/ActionForm";
import { Field, TextArea } from "@/components/Field";
import { PageHeader } from "@/components/PageHeader";
import { PatientFields } from "@/components/PatientForm";
import { ProgressChart } from "@/components/ProgressChart";
import { QUESTIONS } from "@/lib/questionnaire";
import { formatDate, formatDateTime, todayISO } from "@/lib/utils";

const TABS = [
  { id: "resumen", label: "Resumen" },
  { id: "mediciones", label: "Mediciones" },
  { id: "notas", label: "Notas" },
  { id: "planes", label: "Planes" },
  { id: "analiticas", label: "Analíticas" },
  { id: "registros", label: "Registros del cliente" },
  { id: "pagos", label: "Pagos" },
  { id: "cuestionario", label: "Cuestionario" },
  { id: "chat", label: "Chat" },
  { id: "datos", label: "Datos" },
] as const;

type Tab = (typeof TABS)[number]["id"];

export default async function PatientPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const me = await requireNutritionist();
  const { id } = await params;
  const { tab: rawTab } = await searchParams;
  const p = getOwnedPatient(me.id, Number(id));
  if (!p) notFound();
  const tab: Tab = TABS.some((t) => t.id === rawTab) ? (rawTab as Tab) : "resumen";

  const ms = db
    .select()
    .from(schema.measurements)
    .where(eq(schema.measurements.patientId, p.id))
    .orderBy(asc(schema.measurements.date), asc(schema.measurements.id))
    .all();
  const lastWeight = [...ms].reverse().find((m) => m.weightKg !== null)?.weightKg ?? null;

  return (
    <>
      <PageHeader
        title={p.name}
        subtitle={[
          p.birthDate ? `${ageFromBirthDate(p.birthDate)} años` : null,
          p.goal,
          p.archived ? "Archivado" : null,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <form action={archivePatientAction}>
            <input type="hidden" name="patientId" value={p.id} />
            <button className="btn-secondary">{p.archived ? "Reactivar" : "Archivar"}</button>
          </form>
        }
      />
      <nav className="mb-6 flex flex-wrap gap-1 border-b border-slate-200">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={`/pacientes/${p.id}?tab=${t.id}`}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${
              tab === t.id ? "border-brand-600 font-medium text-brand-700" : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "resumen" && <Summary p={p} lastWeight={lastWeight} ms={ms} />}
      {tab === "mediciones" && <Measurements patientId={p.id} heightCm={p.heightCm} ms={ms} />}
      {tab === "notas" && <Notes patientId={p.id} />}
      {tab === "planes" && <Plans patientId={p.id} />}
      {tab === "registros" && <ClientLogs patientId={p.id} />}
      {tab === "analiticas" && <Labs patientId={p.id} />}
      {tab === "pagos" && <Payments patientId={p.id} />}
      {tab === "cuestionario" && <Questionnaire patientId={p.id} />}
      {tab === "chat" && <Chat patientId={p.id} />}
      {tab === "datos" && (
        <div className="card max-w-3xl">
          <ActionForm action={updatePatientAction}>
            <input type="hidden" name="patientId" value={p.id} />
            <PatientFields p={p} />
          </ActionForm>
        </div>
      )}
    </>
  );
}

type Patient = typeof schema.patients.$inferSelect;
type Measurement = typeof schema.measurements.$inferSelect;

function Summary({ p, lastWeight, ms }: { p: Patient; lastWeight: number | null; ms: Measurement[] }) {
  const missing: string[] = [];
  if (!p.sex) missing.push("sexo");
  if (!p.birthDate) missing.push("fecha de nacimiento");
  if (!p.heightCm) missing.push("altura");
  if (lastWeight === null) missing.push("un peso");
  const activity = (p.activityLevel in ACTIVITY_LEVELS ? p.activityLevel : "ligero") as ActivityLevel;
  const body =
    missing.length === 0
      ? { sex: p.sex!, weightKg: lastWeight!, heightCm: p.heightCm!, ageYears: ageFromBirthDate(p.birthDate!) }
      : null;
  const mif = body ? energyNeeds(body, activity, "mifflin") : null;
  const hb = body ? energyNeeds(body, activity, "harris") : null;
  const first = ms.find((m) => m.weightKg !== null)?.weightKg ?? null;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="card lg:col-span-2">
        <h2 className="mb-3 font-semibold">Necesidades energéticas</h2>
        {!body ? (
          <p className="text-sm text-slate-600">
            Para calcularlas falta: {missing.join(", ")}. Complétalo en{" "}
            <Link className="btn-link" href={`/pacientes/${p.id}?tab=datos`}>Datos</Link> o{" "}
            <Link className="btn-link" href={`/pacientes/${p.id}?tab=mediciones`}>Mediciones</Link>.
          </p>
        ) : (
          <>
            <table className="table">
              <thead>
                <tr>
                  <th>Ecuación</th>
                  <th>Reposo (kcal/día)</th>
                  <th>Total con actividad (kcal/día)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Mifflin-St Jeor</td>
                  <td>{mif!.restingKcal}</td>
                  <td className="font-semibold">{mif!.totalKcal}</td>
                </tr>
                <tr>
                  <td>Harris-Benedict revisada</td>
                  <td>{hb!.restingKcal}</td>
                  <td className="font-semibold">{hb!.totalKcal}</td>
                </tr>
              </tbody>
            </table>
            <p className="mt-3 text-xs text-slate-500">
              Calculado con {String(body.weightKg).replace(".", ",")} kg, {body.heightCm} cm, {body.ageYears} años y actividad{" "}
              {ACTIVITY_LEVELS[activity].label.toLowerCase()} (×{ACTIVITY_LEVELS[activity].factor}).
            </p>
          </>
        )}
      </div>
      <div className="card space-y-2 text-sm">
        <h2 className="mb-1 font-semibold">De un vistazo</h2>
        <p>
          Peso actual: <b>{lastWeight !== null ? `${String(lastWeight).replace(".", ",")} kg` : "—"}</b>
          {first !== null && lastWeight !== null && first !== lastWeight && (
            <span className="text-slate-500">
              {" "}({lastWeight - first > 0 ? "+" : ""}
              {(Math.round((lastWeight - first) * 10) / 10).toString().replace(".", ",")} kg desde el inicio)
            </span>
          )}
        </p>
        {lastWeight !== null && p.heightCm && (
          <p>
            IMC: <b>{String(bmi(lastWeight, p.heightCm)).replace(".", ",")}</b> ({bmiCategory(bmi(lastWeight, p.heightCm))})
          </p>
        )}
        <p>Alergias: {p.allergies ?? "ninguna registrada"}</p>
        <div className="mt-3 rounded-lg bg-brand-50 p-3">
          <p className="text-xs text-slate-600">Código para la app del cliente</p>
          <p className="font-mono text-lg font-semibold tracking-widest">{p.inviteCode}</p>
          <p className="text-xs text-slate-600">
            {p.userId ? "El cliente ya está conectado." : "Dáselo al cliente para que cree su cuenta en la app."}
          </p>
          <p className="mt-2 text-xs text-slate-600">
            Sin instalar nada (por ejemplo en iPhone), el cliente puede abrir la app en{" "}
            <a className="btn-link" href="/app" target="_blank" rel="noopener noreferrer">/app</a> desde el navegador de su móvil.
          </p>
        </div>
      </div>
    </div>
  );
}

function Measurements({ patientId, heightCm, ms }: { patientId: number; heightCm: number | null; ms: Measurement[] }) {
  const weights = ms.filter((m) => m.weightKg !== null).map((m) => ({ date: m.date, value: m.weightKg! }));
  const fat = ms.filter((m) => m.bodyFatPct !== null).map((m) => ({ date: m.date, value: m.bodyFatPct! }));
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="card lg:col-span-2">
        <h2 className="mb-3 font-semibold">Evolución del peso</h2>
        <ProgressChart data={weights} unit="kg" />
        {fat.length >= 2 && (
          <>
            <h2 className="mb-3 mt-6 font-semibold">Evolución del % de grasa</h2>
            <ProgressChart data={fat} unit="%" color="#d97706" />
          </>
        )}
      </div>
      <div className="card">
        <h2 className="mb-3 font-semibold">Nueva medición</h2>
        <ActionForm action={addMeasurementAction} resetOnOk className="space-y-3">
          <input type="hidden" name="patientId" value={patientId} />
          <Field label="Fecha" name="date" type="date" defaultValue={todayISO()} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Peso (kg)" name="weightKg" type="number" step="0.1" />
            <Field label="Grasa (%)" name="bodyFatPct" type="number" step="0.1" />
            <Field label="Masa muscular (kg)" name="muscleKg" type="number" step="0.1" />
            <Field label="Cintura (cm)" name="waistCm" type="number" step="0.1" />
            <Field label="Cadera (cm)" name="hipCm" type="number" step="0.1" />
          </div>
          <Field label="Observaciones" name="notes" />
        </ActionForm>
      </div>
      <div className="card p-0 lg:col-span-3">
        <table className="table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Peso</th>
              <th>IMC</th>
              <th>Grasa</th>
              <th>Músculo</th>
              <th>Cintura</th>
              <th>Cadera</th>
              <th>ICC</th>
              <th>Origen</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {[...ms].reverse().map((m) => (
              <tr key={m.id}>
                <td>{formatDate(m.date)}</td>
                <td>{m.weightKg ?? "—"}</td>
                <td>{m.weightKg && heightCm ? bmi(m.weightKg, heightCm) : "—"}</td>
                <td>{m.bodyFatPct ?? "—"}</td>
                <td>{m.muscleKg ?? "—"}</td>
                <td>{m.waistCm ?? "—"}</td>
                <td>{m.hipCm ?? "—"}</td>
                <td>{m.waistCm && m.hipCm ? waistHipRatio(m.waistCm, m.hipCm) : "—"}</td>
                <td>{m.source === "paciente" ? "App del cliente" : "Consulta"}</td>
                <td>
                  <form action={deleteMeasurementAction}>
                    <input type="hidden" name="patientId" value={patientId} />
                    <input type="hidden" name="id" value={m.id} />
                    <button className="text-xs text-red-600 hover:underline">Borrar</button>
                  </form>
                </td>
              </tr>
            ))}
            {ms.length === 0 && (
              <tr>
                <td colSpan={10} className="text-slate-500">Sin mediciones todavía.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Notes({ patientId }: { patientId: number }) {
  const notes = db
    .select()
    .from(schema.consultationNotes)
    .where(eq(schema.consultationNotes.patientId, patientId))
    .orderBy(desc(schema.consultationNotes.date), desc(schema.consultationNotes.id))
    .all();
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="card">
        <h2 className="mb-3 font-semibold">Nueva nota de consulta</h2>
        <ActionForm action={addNoteAction} resetOnOk className="space-y-3">
          <input type="hidden" name="patientId" value={patientId} />
          <Field label="Fecha" name="date" type="date" defaultValue={todayISO()} />
          <TextArea label="Nota" name="content" rows={8} required />
        </ActionForm>
      </div>
      <div className="space-y-3 lg:col-span-2">
        {notes.length === 0 && <p className="text-sm text-slate-500">Sin notas todavía.</p>}
        {notes.map((n) => (
          <div key={n.id} className="card">
            <p className="mb-2 text-xs font-medium text-slate-500">{formatDate(n.date)}</p>
            <p className="whitespace-pre-wrap text-sm">{n.content}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Plans({ patientId }: { patientId: number }) {
  const plans = db
    .select()
    .from(schema.mealPlans)
    .where(eq(schema.mealPlans.patientId, patientId))
    .orderBy(desc(schema.mealPlans.createdAt))
    .all();
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="card">
        <h2 className="mb-3 font-semibold">Nuevo plan de alimentación</h2>
        <ActionForm action={createPlanAction} submitLabel="Crear y editar" className="space-y-3">
          <input type="hidden" name="patientId" value={patientId} />
          <Field label="Título" name="title" defaultValue="Plan de alimentación" />
          <Field label="Objetivo (kcal/día)" name="targetKcal" type="number" />
        </ActionForm>
      </div>
      <div className="card p-0 lg:col-span-2">
        <table className="table">
          <thead>
            <tr>
              <th>Plan</th>
              <th>Objetivo</th>
              <th>Creado</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {plans.map((pl) => (
              <tr key={pl.id}>
                <td>
                  <Link className="btn-link" href={`/pacientes/${patientId}/planes/${pl.id}`}>{pl.title}</Link>
                </td>
                <td>{pl.targetKcal ? `${pl.targetKcal} kcal` : "—"}</td>
                <td>{formatDate(pl.createdAt)}</td>
                <td>{pl.active ? <span className="font-medium text-brand-700">Activo en la app</span> : "Borrador"}</td>
              </tr>
            ))}
            {plans.length === 0 && (
              <tr>
                <td colSpan={4} className="text-slate-500">Sin planes todavía.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const LOG_LABEL: Record<string, string> = { agua: "Agua", comida: "Comida", habito: "Hábito" };

function ClientLogs({ patientId }: { patientId: number }) {
  const logs = db
    .select()
    .from(schema.clientLogs)
    .where(eq(schema.clientLogs.patientId, patientId))
    .orderBy(desc(schema.clientLogs.date), desc(schema.clientLogs.id))
    .limit(200)
    .all();
  return (
    <div className="card p-0">
      <table className="table">
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Tipo</th>
            <th>Detalle</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((l) => (
            <tr key={l.id}>
              <td>{formatDate(l.date)}</td>
              <td>{LOG_LABEL[l.kind]}</td>
              <td>
                {l.kind === "agua" ? `${l.value} ml` : l.note}
                {l.mealType ? ` (${l.mealType.replace("_", " ")})` : ""}
              </td>
            </tr>
          ))}
          {logs.length === 0 && (
            <tr>
              <td colSpan={3} className="text-slate-500">El cliente todavía no ha registrado nada desde la app.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function Questionnaire({ patientId }: { patientId: number }) {
  const q = db.select().from(schema.questionnaires).where(eq(schema.questionnaires.patientId, patientId)).get();
  if (!q) {
    return (
      <div className="card text-sm text-slate-600">
        El cliente rellena el cuestionario inicial y el consentimiento RGPD desde la app al crear su cuenta. Todavía no lo ha enviado.
      </div>
    );
  }
  return (
    <div className="card max-w-3xl space-y-4">
      <p className="text-xs text-slate-500">
        Enviado el {formatDateTime(q.submittedAt)} · Consentimiento de tratamiento de datos de salud aceptado el {formatDateTime(q.consentAt)}
      </p>
      {QUESTIONS.map((qq) => (
        <div key={qq.id}>
          <p className="text-sm font-medium">{qq.label}</p>
          <p className="whitespace-pre-wrap text-sm text-slate-700">{q.answers[qq.id] || "—"}</p>
        </div>
      ))}
    </div>
  );
}

function Chat({ patientId }: { patientId: number }) {
  db.update(schema.messages)
    .set({ readAt: new Date().toISOString() })
    .where(
      and(eq(schema.messages.patientId, patientId), eq(schema.messages.sender, "client"), isNull(schema.messages.readAt)),
    )
    .run();
  const msgs = db
    .select()
    .from(schema.messages)
    .where(eq(schema.messages.patientId, patientId))
    .orderBy(asc(schema.messages.createdAt), asc(schema.messages.id))
    .all();
  return (
    <div className="card max-w-3xl">
      <div className="mb-4 max-h-[28rem] space-y-2 overflow-y-auto">
        {msgs.length === 0 && <p className="text-sm text-slate-500">Todavía no hay mensajes.</p>}
        {msgs.map((m) => (
          <div key={m.id} className={`flex ${m.sender === "nutritionist" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm ${
                m.sender === "nutritionist" ? "bg-brand-600 text-white" : "bg-slate-100"
              }`}
            >
              <p className="whitespace-pre-wrap">{m.content}</p>
              <p className="mt-1 text-[10px] opacity-70">{formatDateTime(m.createdAt)}</p>
            </div>
          </div>
        ))}
      </div>
      <ActionForm action={sendMessageAction} submitLabel="Enviar" resetOnOk>
        <input type="hidden" name="patientId" value={patientId} />
        <textarea className="input" name="content" rows={2} placeholder="Escribe un mensaje…" required />
      </ActionForm>
    </div>
  );
}

function Labs({ patientId }: { patientId: number }) {
  const rows = db
    .select()
    .from(schema.labResults)
    .where(eq(schema.labResults.patientId, patientId))
    .orderBy(asc(schema.labResults.date), asc(schema.labResults.id))
    .all();
  const markers = LAB_MARKERS.filter((m) => rows.some((r) => r.marker === m.id));
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        {markers.length === 0 && <p className="card text-sm text-slate-500">Sin analíticas registradas.</p>}
        {markers.map((m) => {
          const data = rows.filter((r) => r.marker === m.id);
          const last = data.at(-1)!;
          const flag = labFlag(m, last.value);
          return (
            <div key={m.id} className="card">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-semibold">{m.label}</h2>
                <p className="text-sm">
                  Último: <b>{String(last.value).replace(".", ",")} {m.unit}</b>{" "}
                  <span className={flag === "normal" ? "text-brand-700" : "text-amber-600"}>({flag})</span>
                  <span className="text-xs text-slate-500"> · referencia {labRangeText(m)}</span>
                </p>
              </div>
              <ProgressChart data={data.map((d) => ({ date: d.date, value: d.value }))} unit={m.unit} color="#7c3aed" />
              <table className="table mt-2">
                <tbody>
                  {[...data].reverse().map((d) => (
                    <tr key={d.id}>
                      <td>{formatDate(d.date)}</td>
                      <td>
                        {String(d.value).replace(".", ",")} {m.unit}
                      </td>
                      <td className="text-xs text-slate-500">{d.notes}</td>
                      <td className="w-16">
                        <form action={deleteLabAction}>
                          <input type="hidden" name="patientId" value={patientId} />
                          <input type="hidden" name="id" value={d.id} />
                          <button className="text-xs text-red-600 hover:underline">Borrar</button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
      <div className="card h-fit">
        <h2 className="mb-3 font-semibold">Añadir resultado</h2>
        <ActionForm action={addLabAction} resetOnOk className="space-y-3">
          <input type="hidden" name="patientId" value={patientId} />
          <label>
            <span className="label">Parámetro</span>
            <select className="input" name="marker" required>
              {LAB_MARKERS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} ({m.unit})
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Valor" name="value" type="number" step="0.01" required />
            <Field label="Fecha" name="date" type="date" defaultValue={todayISO()} />
          </div>
          <Field label="Observaciones" name="notes" />
        </ActionForm>
        <p className="mt-3 text-xs text-slate-500">Los rangos de referencia son orientativos para adultos; usa los de tu laboratorio.</p>
      </div>
    </div>
  );
}

function Payments({ patientId }: { patientId: number }) {
  const rows = db
    .select()
    .from(schema.payments)
    .where(eq(schema.payments.patientId, patientId))
    .orderBy(desc(schema.payments.date), desc(schema.payments.id))
    .all();
  const done = db
    .select({ id: schema.appointments.id })
    .from(schema.appointments)
    .where(and(eq(schema.appointments.patientId, patientId), eq(schema.appointments.status, "realizada")))
    .all().length;
  const paidSessions = rows.reduce((s, r) => s + r.sessions, 0);
  const balance = paidSessions - done;
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <div className="card text-sm">
          Sesiones pagadas: <b>{paidSessions}</b> · Consultas realizadas: <b>{done}</b> ·{" "}
          {balance >= 0 ? (
            <span className="text-brand-700">
              Le quedan <b>{balance}</b> {balance === 1 ? "sesión" : "sesiones"}
            </span>
          ) : (
            <span className="text-amber-600">
              Tiene <b>{-balance}</b> {balance === -1 ? "consulta pendiente" : "consultas pendientes"} de pago
            </span>
          )}
        </div>
        <div className="card p-0">
          <table className="table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Factura</th>
                <th>Concepto</th>
                <th>Sesiones</th>
                <th>Total</th>
                <th>Pago</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{formatDate(r.date)}</td>
                  <td>
                    <Link className="btn-link" href={`/facturacion/${r.id}`}>{r.invoiceNumber}</Link>
                  </td>
                  <td>{r.concept}</td>
                  <td>{r.sessions}</td>
                  <td>{formatEuros(r.totalCents)}</td>
                  <td className="capitalize">{r.method}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-slate-500">Sin cobros registrados.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <div className="card h-fit">
        <h2 className="mb-3 font-semibold">Registrar cobro</h2>
        <ActionForm action={createPaymentAction} resetOnOk className="space-y-3">
          <input type="hidden" name="patientId" value={patientId} />
          <Field label="Concepto" name="concept" defaultValue="Consulta de nutrición" required />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Importe sin IVA (€)" name="amount" placeholder="45,00" required />
            <Field label="Sesiones incluidas" name="sessions" type="number" defaultValue={1} />
            <Field label="Fecha" name="date" type="date" defaultValue={todayISO()} />
            <label>
              <span className="label">Forma de pago</span>
              <select className="input" name="method" defaultValue="tarjeta">
                <option value="tarjeta">Tarjeta</option>
                <option value="efectivo">Efectivo</option>
                <option value="transferencia">Transferencia</option>
                <option value="bizum">Bizum</option>
              </select>
            </label>
          </div>
        </ActionForm>
        <p className="mt-3 text-xs text-slate-500">
          Para un bono, pon el número de sesiones (por ejemplo 4). El IVA y tus datos fiscales se configuran en{" "}
          <Link className="btn-link" href="/ajustes">Ajustes</Link>.
        </p>
      </div>
    </div>
  );
}
