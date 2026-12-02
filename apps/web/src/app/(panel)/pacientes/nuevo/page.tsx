import { ActionForm } from "@/components/ActionForm";
import { PageHeader } from "@/components/PageHeader";
import { PatientFields } from "@/components/PatientForm";
import { createPatientAction } from "@/lib/actions";

export default function NewPatientPage() {
  return (
    <>
      <PageHeader title="Nuevo paciente" />
      <div className="card max-w-3xl">
        <ActionForm action={createPatientAction} submitLabel="Crear paciente">
          <PatientFields />
        </ActionForm>
      </div>
    </>
  );
}
