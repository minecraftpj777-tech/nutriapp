import { and, asc, count, eq, isNull, like, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireNutritionist } from "@/lib/auth";
import { createFoodAction, deleteFoodAction, importFoodsAction } from "@/lib/actions";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/Field";
import { PageHeader } from "@/components/PageHeader";

const PAGE = 100;

export default async function FoodsPage({ searchParams }: { searchParams: Promise<{ q?: string; p?: string }> }) {
  const me = await requireNutritionist();
  const { q, p } = await searchParams;
  const page = Math.max(1, Number(p) || 1);
  const visible = or(isNull(schema.foods.nutritionistId), eq(schema.foods.nutritionistId, me.id));
  const where = q ? and(visible, like(schema.foods.name, `%${q}%`)) : visible;
  const [{ n: total }] = db.select({ n: count() }).from(schema.foods).where(where).all();
  const rows = db
    .select()
    .from(schema.foods)
    .where(where)
    .orderBy(asc(schema.foods.name))
    .limit(PAGE)
    .offset((page - 1) * PAGE)
    .all();
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const qs = (n: number) => `?${new URLSearchParams({ ...(q ? { q } : {}), p: String(n) })}`;

  return (
    <>
      <PageHeader title="Alimentos" subtitle={`${total} alimentos · valores por 100 g de porción comestible`} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <form className="flex gap-2">
            <input className="input max-w-xs" name="q" defaultValue={q} placeholder="Buscar alimento" />
            <button className="btn-secondary">Buscar</button>
          </form>
          <div className="card p-0">
            <table className="table">
              <thead>
                <tr>
                  <th>Alimento</th>
                  <th>Categoría</th>
                  <th>kcal</th>
                  <th>Prot. (g)</th>
                  <th>Hidr. (g)</th>
                  <th>Grasa (g)</th>
                  <th>Fibra (g)</th>
                  <th>Fuente</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((f) => (
                  <tr key={f.id}>
                    <td>{f.name}</td>
                    <td>{f.category}</td>
                    <td>{f.kcal}</td>
                    <td>{f.protein}</td>
                    <td>{f.carbs}</td>
                    <td>{f.fat}</td>
                    <td>{f.fiber ?? "—"}</td>
                    <td className="text-xs text-slate-500">{f.source}</td>
                    <td>
                      {f.nutritionistId === me.id && (
                        <form action={deleteFoodAction}>
                          <input type="hidden" name="id" value={f.id} />
                          <button className="text-xs text-red-600 hover:underline" title="Solo se borra si no está en ningún plan">
                            Borrar
                          </button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pages > 1 && (
            <div className="flex items-center gap-3 text-sm">
              {page > 1 && <a className="btn-link" href={qs(page - 1)}>Anterior</a>}
              <span>Página {page} de {pages}</span>
              {page < pages && <a className="btn-link" href={qs(page + 1)}>Siguiente</a>}
            </div>
          )}
        </div>
        <div className="space-y-4">
          <div className="card">
            <h2 className="mb-3 font-semibold">Añadir alimento propio</h2>
            <ActionForm action={createFoodAction} resetOnOk className="space-y-3">
              <Field label="Nombre" name="name" required />
              <Field label="Categoría" name="category" placeholder="Otros" />
              <div className="grid grid-cols-2 gap-3">
                <Field label="kcal / 100 g" name="kcal" type="number" step="0.1" required />
                <Field label="Proteínas (g)" name="protein" type="number" step="0.1" required />
                <Field label="Hidratos (g)" name="carbs" type="number" step="0.1" required />
                <Field label="Grasas (g)" name="fat" type="number" step="0.1" required />
                <Field label="Fibra (g)" name="fiber" type="number" step="0.1" />
              </div>
            </ActionForm>
          </div>
          <div className="card">
            <h2 className="mb-2 font-semibold">Importar CSV (por ejemplo, BEDCA)</h2>
            <p className="mb-3 text-xs text-slate-600">
              Columnas en este orden, con cabecera: nombre; categoría; kcal; proteínas; hidratos; grasas; fibra. Separador ; o , y
              decimales con coma o punto. Valores por 100 g.
            </p>
            <ActionForm action={importFoodsAction} submitLabel="Importar" encType="multipart/form-data">
              <input className="text-sm" type="file" name="file" accept=".csv,text/csv" required />
            </ActionForm>
          </div>
        </div>
      </div>
    </>
  );
}
