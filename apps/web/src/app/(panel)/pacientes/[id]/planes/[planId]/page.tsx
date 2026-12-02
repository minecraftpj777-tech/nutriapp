import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, isNull, or } from "drizzle-orm";
import { DIET_RESTRICTIONS, MEAL_TYPES, energySplit, formatGrams, nutrientsFor, planTotals, roundNutrients, shoppingList } from "@nutriapp/core";
import { db, schema } from "@/db";
import { getOwnedPatient, requireNutritionist } from "@/lib/auth";
import {
  activatePlanAction,
  addPlanItemAction,
  clearPlanAction,
  generatePlanAction,
  updatePlanItemAction,
  duplicatePlanAction,
  removePlanItemAction,
  updatePlanAction,
} from "@/lib/actions";
import { ActionForm } from "@/components/ActionForm";
import { Field, TextArea } from "@/components/Field";
import { FoodPicker } from "@/components/FoodPicker";
import { PageHeader } from "@/components/PageHeader";
import { PrintButton } from "@/components/PrintButton";
import { getPlanItems } from "@/lib/plans";

const fmt = (n: number) => String(n).replace(".", ",");

export default async function PlanPage({ params }: { params: Promise<{ id: string; planId: string }> }) {
  const me = await requireNutritionist();
  const { id, planId } = await params;
  const patient = getOwnedPatient(me.id, Number(id));
  if (!patient) notFound();
  const plan = db
    .select()
    .from(schema.mealPlans)
    .where(and(eq(schema.mealPlans.id, Number(planId)), eq(schema.mealPlans.patientId, patient.id)))
    .get();
  if (!plan) notFound();

  const rows = getPlanItems(plan.id);
  const items = rows.map((r) => ({ mealType: r.item.mealType, grams: r.item.grams, food: r.food }));
  const totals = planTotals(items);
  const split = energySplit(totals.day);
  const shop = shoppingList(items, 7);
  const foods = db
    .select({ id: schema.foods.id, name: schema.foods.name, category: schema.foods.category, kcal: schema.foods.kcal })
    .from(schema.foods)
    .where(or(isNull(schema.foods.nutritionistId), eq(schema.foods.nutritionistId, me.id)))
    .orderBy(asc(schema.foods.name))
    .all();
  const diff = plan.targetKcal ? totals.day.kcal - plan.targetKcal : null;

  return (
    <>
      <PageHeader
        title={plan.title}
        subtitle={`${patient.name} · ${plan.active ? "Activo en la app del cliente" : "Borrador (el cliente no lo ve)"}`}
        actions={
          <div className="flex gap-2 print:hidden">
            <Link className="btn-secondary" href={`/pacientes/${patient.id}?tab=planes`}>Volver</Link>
            <PrintButton />
            <form action={duplicatePlanAction}>
              <input type="hidden" name="planId" value={plan.id} />
              <button className="btn-secondary">Duplicar</button>
            </form>
            {!plan.active && (
              <form action={activatePlanAction}>
                <input type="hidden" name="planId" value={plan.id} />
                <button className="btn">Activar en la app</button>
              </form>
            )}
          </div>
        }
      />

      <div className="mb-4 grid gap-4 md:grid-cols-4">
        <div className="card">
          <p className="text-xs text-slate-500">Energía del día</p>
          <p className="text-2xl font-semibold">{totals.day.kcal} kcal</p>
          {diff !== null && (
            <p className={`text-xs ${Math.abs(diff) <= plan.targetKcal! * 0.05 ? "text-brand-700" : "text-amber-600"}`}>
              Objetivo {plan.targetKcal} kcal ({diff > 0 ? "+" : ""}{diff})
            </p>
          )}
        </div>
        <div className="card">
          <p className="text-xs text-slate-500">Proteínas</p>
          <p className="text-2xl font-semibold">{fmt(totals.day.protein)} g</p>
          <p className="text-xs text-slate-500">{split.proteinPct} % de la energía</p>
        </div>
        <div className="card">
          <p className="text-xs text-slate-500">Hidratos</p>
          <p className="text-2xl font-semibold">{fmt(totals.day.carbs)} g</p>
          <p className="text-xs text-slate-500">{split.carbsPct} % · fibra {fmt(totals.day.fiber)} g</p>
        </div>
        <div className="card">
          <p className="text-xs text-slate-500">Grasas</p>
          <p className="text-2xl font-semibold">{fmt(totals.day.fat)} g</p>
          <p className="text-xs text-slate-500">{split.fatPct} % de la energía</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {MEAL_TYPES.map((m) => {
            const mealRows = rows.filter((r) => r.item.mealType === m.id);
            const t = totals.byMeal[m.id];
            return (
              <div key={m.id} className="card p-0">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                  <h2 className="font-semibold">{m.label}</h2>
                  {t && (
                    <p className="text-xs text-slate-600">
                      {t.kcal} kcal · P {fmt(t.protein)} g · H {fmt(t.carbs)} g · G {fmt(t.fat)} g
                    </p>
                  )}
                </div>
                {mealRows.length === 0 ? (
                  <p className="px-5 py-3 text-sm text-slate-400">Sin alimentos</p>
                ) : (
                  <table className="table">
                    <tbody>
                      {mealRows.map((r) => {
                        const n = roundNutrients(nutrientsFor(r.food, r.item.grams));
                        return (
                          <tr key={r.item.id}>
                            <td>{r.food.name}</td>
                            <td className="w-28">
                              <span className="hidden print:inline">{fmt(r.item.grams)} g</span>
                              <form action={updatePlanItemAction} className="flex items-center gap-1 print:hidden">
                                <input type="hidden" name="planId" value={plan.id} />
                                <input type="hidden" name="itemId" value={r.item.id} />
                                <input
                                  className="w-16 rounded border border-slate-200 px-1 py-0.5 text-right text-sm"
                                  name="grams"
                                  type="number"
                                  min={1}
                                  max={2000}
                                  defaultValue={r.item.grams}
                                  aria-label={`Gramos de ${r.food.name}`}
                                />
                                <button className="text-xs text-brand-700 hover:underline" title="Guardar cantidad">g ✓</button>
                              </form>
                            </td>
                            <td className="w-24 text-slate-600">{n.kcal} kcal</td>
                            <td className="w-48 text-xs text-slate-500">
                              P {fmt(n.protein)} · H {fmt(n.carbs)} · G {fmt(n.fat)}
                            </td>
                            <td className="w-16 print:hidden">
                              <form action={removePlanItemAction}>
                                <input type="hidden" name="planId" value={plan.id} />
                                <input type="hidden" name="itemId" value={r.item.id} />
                                <button className="text-xs text-red-600 hover:underline">Quitar</button>
                              </form>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            );
          })}
        </div>

        <div className="space-y-4 print:hidden">
          {rows.length === 0 ? (
            <div className="card">
              <h2 className="mb-1 font-semibold">Generar propuesta automática</h2>
              <p className="mb-3 text-xs text-slate-500">
                Reparte las calorías en 5 comidas con alimentos de tu base. Después puedes ajustar cantidades y cambiar alimentos.
              </p>
              <ActionForm action={generatePlanAction} submitLabel="Generar" className="space-y-3">
                <input type="hidden" name="planId" value={plan.id} />
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Objetivo (kcal/día)" name="targetKcal" type="number" defaultValue={plan.targetKcal} required />
                  <label>
                    <span className="label">Variante de menú</span>
                    <select className="input" name="variant" defaultValue="0">
                      {[0, 1, 2, 3, 4, 5].map((v) => (
                        <option key={v} value={v}>Opción {v + 1}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-1 text-sm">
                  {Object.entries(DIET_RESTRICTIONS).map(([k, v]) => (
                    <label key={k} className="flex items-center gap-2">
                      <input type="checkbox" name={k} /> {v.label}
                    </label>
                  ))}
                </div>
              </ActionForm>
            </div>
          ) : (
            <details className="card">
              <summary className="cursor-pointer text-sm font-medium text-slate-700">Vaciar plan para volver a generarlo</summary>
              <form action={clearPlanAction} className="mt-3 space-y-2 text-sm">
                <input type="hidden" name="planId" value={plan.id} />
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="confirm" required /> Sí, quitar todos los alimentos de este plan
                </label>
                <button className="btn-secondary">Vaciar plan</button>
              </form>
            </details>
          )}
          <div className="card">
            <h2 className="mb-3 font-semibold">Añadir alimento</h2>
            <ActionForm action={addPlanItemAction} submitLabel="Añadir" className="space-y-3">
              <input type="hidden" name="planId" value={plan.id} />
              <label>
                <span className="label">Comida</span>
                <select className="input" name="mealType" defaultValue="desayuno">
                  {MEAL_TYPES.map((m) => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
              </label>
              <FoodPicker foods={foods} />
              <Field label="Cantidad (g)" name="grams" type="number" step="1" required />
            </ActionForm>
          </div>
          <div className="card">
            <h2 className="mb-3 font-semibold">Ajustes del plan</h2>
            <ActionForm action={updatePlanAction} className="space-y-3">
              <input type="hidden" name="planId" value={plan.id} />
              <Field label="Título" name="title" defaultValue={plan.title} />
              <Field label="Objetivo (kcal/día)" name="targetKcal" type="number" defaultValue={plan.targetKcal} />
              <TextArea label="Indicaciones para el cliente" name="notes" defaultValue={plan.notes} rows={4} />
            </ActionForm>
          </div>
          <div className="card">
            <h2 className="mb-3 font-semibold">Lista de la compra (7 días)</h2>
            {shop.length === 0 ? (
              <p className="text-sm text-slate-500">Añade alimentos al plan.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {shop.map((s) => (
                  <li key={String(s.foodId)} className="flex justify-between">
                    <span>{s.name}</span>
                    <span className="text-slate-600">{formatGrams(s.grams)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
      {plan.notes && (
        <div className="card mt-4">
          <h2 className="mb-2 font-semibold">Indicaciones</h2>
          <p className="whitespace-pre-wrap text-sm">{plan.notes}</p>
        </div>
      )}
    </>
  );
}
