import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireNutritionist } from "@/lib/auth";
import { updateSettingsAction } from "@/lib/actions";
import { ActionForm } from "@/components/ActionForm";
import { Field, TextArea } from "@/components/Field";
import { PageHeader } from "@/components/PageHeader";

export default async function SettingsPage() {
  const me = await requireNutritionist();
  const u = db.select().from(schema.users).where(eq(schema.users.id, me.id)).get()!;
  return (
    <>
      <PageHeader title="Ajustes" subtitle="Tus datos profesionales, que aparecen en las facturas" />
      <div className="card max-w-2xl">
        <ActionForm action={updateSettingsAction} className="grid gap-3 md:grid-cols-2">
          <Field label="Nombre y apellidos" name="name" defaultValue={u.name} required />
          <Field label="Nombre comercial (opcional)" name="businessName" defaultValue={u.businessName} />
          <Field label="NIF" name="taxId" defaultValue={u.taxId} />
          <Field label="IVA aplicado (%)" name="vatPct" type="number" step="0.01" defaultValue={u.vatPct} />
          <TextArea label="Dirección fiscal" name="address" defaultValue={u.address} rows={2} className="md:col-span-2" />
          <TextArea
            label="Nota al pie de las facturas"
            name="invoiceNote"
            defaultValue={u.invoiceNote}
            rows={2}
            className="md:col-span-2"
          />
        </ActionForm>
        <p className="mt-4 text-xs text-slate-500">
          Si tus servicios están exentos de IVA, deja el 0 % e indica en la nota la causa de exención que te haya confirmado tu
          asesor. Revisa con tu gestoría los requisitos de facturación que te apliquen.
        </p>
      </div>
    </>
  );
}
