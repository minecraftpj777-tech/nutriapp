import Link from "next/link";
import { and, desc, eq, gte, lt } from "drizzle-orm";
import { formatEuros } from "@nutriapp/core";
import { db, schema } from "@/db";
import { requireNutritionist } from "@/lib/auth";
import { PageHeader } from "@/components/PageHeader";
import { formatDate } from "@/lib/utils";

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ y?: string }> }) {
  const me = await requireNutritionist();
  const { y } = await searchParams;
  const year = Number(y) >= 2000 && Number(y) <= 2100 ? Number(y) : new Date().getFullYear();
  const rows = db
    .select({ pay: schema.payments, name: schema.patients.name })
    .from(schema.payments)
    .innerJoin(schema.patients, eq(schema.patients.id, schema.payments.patientId))
    .where(
      and(
        eq(schema.payments.nutritionistId, me.id),
        gte(schema.payments.date, `${year}-01-01`),
        lt(schema.payments.date, `${year + 1}-01-01`),
      ),
    )
    .orderBy(desc(schema.payments.date), desc(schema.payments.id))
    .all();
  const total = rows.reduce((s, r) => s + r.pay.totalCents, 0);
  const base = rows.reduce((s, r) => s + r.pay.baseCents, 0);
  return (
    <>
      <PageHeader
        title="Facturación"
        subtitle={`${year}: ${rows.length} facturas · base ${formatEuros(base)} · total ${formatEuros(total)}`}
        actions={
          <div className="flex gap-3 text-sm">
            <Link className="btn-link" href={`/facturacion?y=${year - 1}`}>{year - 1}</Link>
            <Link className="btn-link" href={`/facturacion?y=${year + 1}`}>{year + 1}</Link>
          </div>
        }
      />
      <div className="card p-0">
        <table className="table">
          <thead>
            <tr>
              <th>Factura</th>
              <th>Fecha</th>
              <th>Paciente</th>
              <th>Concepto</th>
              <th>Base</th>
              <th>Total</th>
              <th>Pago</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ pay, name }) => (
              <tr key={pay.id}>
                <td>
                  <Link className="btn-link" href={`/facturacion/${pay.id}`}>{pay.invoiceNumber}</Link>
                </td>
                <td>{formatDate(pay.date)}</td>
                <td>{name}</td>
                <td>{pay.concept}</td>
                <td>{formatEuros(pay.baseCents)}</td>
                <td>{formatEuros(pay.totalCents)}</td>
                <td className="capitalize">{pay.method}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="text-slate-500">
                  No hay cobros en {year}. Se registran desde la ficha de cada paciente, pestaña Pagos.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
