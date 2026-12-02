import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { formatEuros } from "@nutriapp/core";
import { db, schema } from "@/db";
import { requireNutritionist } from "@/lib/auth";
import { PrintButton } from "@/components/PrintButton";
import { formatDate } from "@/lib/utils";

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireNutritionist();
  const { id } = await params;
  const row = db
    .select({ pay: schema.payments, patient: schema.patients })
    .from(schema.payments)
    .innerJoin(schema.patients, eq(schema.patients.id, schema.payments.patientId))
    .where(and(eq(schema.payments.id, Number(id)), eq(schema.payments.nutritionistId, me.id)))
    .get();
  if (!row) notFound();
  const { pay, patient } = row;
  const pro = db.select().from(schema.users).where(eq(schema.users.id, me.id)).get()!;
  const vatCents = pay.totalCents - pay.baseCents;
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex justify-end print:hidden">
        <PrintButton />
      </div>
      <div className="card space-y-6 p-8 print:border-0 print:shadow-none">
        <div className="flex justify-between">
          <div>
            <h1 className="text-2xl font-semibold">Factura</h1>
            <p className="text-sm text-slate-600">Nº {pay.invoiceNumber}</p>
            <p className="text-sm text-slate-600">Fecha: {formatDate(pay.date)}</p>
          </div>
          <div className="text-right text-sm">
            <p className="font-semibold">{pro.businessName ?? pro.name}</p>
            {pro.businessName && <p>{pro.name}</p>}
            {pro.taxId && <p>NIF: {pro.taxId}</p>}
            {pro.address && <p className="whitespace-pre-line">{pro.address}</p>}
          </div>
        </div>
        {!pro.taxId && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-700 print:hidden">
            Faltan tus datos fiscales (NIF y dirección). Añádelos en Ajustes para que la factura sea completa.
          </p>
        )}
        <div className="text-sm">
          <p className="text-xs uppercase text-slate-500">Cliente</p>
          <p className="font-medium">{patient.name}</p>
          {patient.email && <p>{patient.email}</p>}
        </div>
        <table className="table">
          <thead>
            <tr>
              <th>Concepto</th>
              <th className="text-right">Importe</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                {pay.concept}
                {pay.sessions > 1 ? ` (${pay.sessions} sesiones)` : ""}
              </td>
              <td className="text-right">{formatEuros(pay.baseCents)}</td>
            </tr>
            <tr>
              <td className="text-right text-slate-600">Base imponible</td>
              <td className="text-right">{formatEuros(pay.baseCents)}</td>
            </tr>
            <tr>
              <td className="text-right text-slate-600">IVA ({String(pay.vatPct).replace(".", ",")} %)</td>
              <td className="text-right">{formatEuros(vatCents)}</td>
            </tr>
            <tr>
              <td className="text-right font-semibold">Total</td>
              <td className="text-right font-semibold">{formatEuros(pay.totalCents)}</td>
            </tr>
          </tbody>
        </table>
        <p className="text-sm text-slate-600">Forma de pago: <span className="capitalize">{pay.method}</span> (pagado)</p>
        {pro.invoiceNote && <p className="whitespace-pre-line text-xs text-slate-500">{pro.invoiceNote}</p>}
      </div>
    </div>
  );
}
