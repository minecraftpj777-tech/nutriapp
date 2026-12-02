import { ACTIVITY_LEVELS } from "@nutriapp/core";
import { Field, TextArea } from "./Field";
import type { schema } from "@/db";

type Patient = typeof schema.patients.$inferSelect;

/** Campos del paciente, reutilizados en alta y edición (va dentro de un ActionForm). */
export function PatientFields({ p }: { p?: Patient }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Field label="Nombre y apellidos *" name="name" defaultValue={p?.name} required />
      <Field label="Email (para invitarle a la app)" name="email" type="email" defaultValue={p?.email} />
      <Field label="Teléfono" name="phone" defaultValue={p?.phone} />
      <Field label="Fecha de nacimiento" name="birthDate" type="date" defaultValue={p?.birthDate} />
      <label>
        <span className="label">Sexo (para las ecuaciones de gasto)</span>
        <select className="input" name="sex" defaultValue={p?.sex ?? ""}>
          <option value="">Sin indicar</option>
          <option value="mujer">Mujer</option>
          <option value="hombre">Hombre</option>
        </select>
      </label>
      <Field label="Altura (cm)" name="heightCm" type="number" step="0.1" defaultValue={p?.heightCm} />
      <label>
        <span className="label">Nivel de actividad</span>
        <select className="input" name="activityLevel" defaultValue={p?.activityLevel ?? "ligero"}>
          {Object.entries(ACTIVITY_LEVELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label} · ×{v.factor}
            </option>
          ))}
        </select>
      </label>
      <Field label="Objetivo" name="goal" defaultValue={p?.goal} placeholder="Pérdida de grasa, rendimiento…" />
      <TextArea label="Alergias e intolerancias" name="allergies" defaultValue={p?.allergies} rows={2} />
      <TextArea label="Medicación" name="medication" defaultValue={p?.medication} rows={2} />
      <TextArea label="Historia clínica" name="clinicalHistory" defaultValue={p?.clinicalHistory} rows={4} className="md:col-span-2" />
    </div>
  );
}
