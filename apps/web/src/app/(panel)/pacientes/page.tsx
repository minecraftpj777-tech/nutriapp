import Link from "next/link";
import { and, asc, eq, like } from "drizzle-orm";
import { ageFromBirthDate } from "@nutriapp/core";
import { db, schema } from "@/db";
import { requireNutritionist } from "@/lib/auth";
import { PageHeader } from "@/components/PageHeader";

export default async function PatientsPage({ searchParams }: { searchParams: Promise<{ q?: string; archivados?: string }> }) {
  const me = await requireNutritionist();
  const { q, archivados } = await searchParams;
  const showArchived = archivados === "1";
  const conds = [eq(schema.patients.nutritionistId, me.id), eq(schema.patients.archived, showArchived)];
  if (q) conds.push(like(schema.patients.name, `%${q}%`));
  const rows = db.select().from(schema.patients).where(and(...conds)).orderBy(asc(schema.patients.name)).all();

  return (
    <>
      <PageHeader
        title={showArchived ? "Pacientes archivados" : "Pacientes"}
        subtitle={`${rows.length} ${rows.length === 1 ? "paciente" : "pacientes"}`}
        actions={<Link className="btn" href="/pacientes/nuevo">Nuevo paciente</Link>}
      />
      <form className="mb-4 flex gap-2">
        <input className="input max-w-xs" name="q" defaultValue={q} placeholder="Buscar por nombre" />
        {showArchived && <input type="hidden" name="archivados" value="1" />}
        <button className="btn-secondary">Buscar</button>
        <Link className="btn-link self-center" href={showArchived ? "/pacientes" : "/pacientes?archivados=1"}>
          {showArchived ? "Ver activos" : "Ver archivados"}
        </Link>
      </form>
      <div className="card p-0">
        {rows.length === 0 ? (
          <p className="p-5 text-sm text-slate-500">
            {q ? "Ningún paciente coincide con la búsqueda." : "Todavía no hay pacientes. Crea el primero."}
          </p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Edad</th>
                <th>Objetivo</th>
                <th>App</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link className="btn-link" href={`/pacientes/${p.id}`}>{p.name}</Link>
                  </td>
                  <td>{p.birthDate ? `${ageFromBirthDate(p.birthDate)} años` : "—"}</td>
                  <td>{p.goal ?? "—"}</td>
                  <td>{p.userId ? <span className="text-brand-700">Conectado</span> : <span className="text-slate-400">Pendiente</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
