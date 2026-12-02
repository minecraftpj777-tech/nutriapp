import Link from "next/link";
import { AuthCard } from "@/components/AuthCard";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/Field";
import { registerAction } from "@/lib/actions";

export default function RegisterPage() {
  return (
    <AuthCard
      title="Crear cuenta de nutricionista"
      footer={
        <>
          ¿Ya tienes cuenta? <Link className="btn-link" href="/login">Entrar</Link>
        </>
      }
    >
      <ActionForm action={registerAction} submitLabel="Crear cuenta" className="space-y-3">
        <Field label="Nombre y apellidos" name="name" required />
        <Field label="Email" name="email" type="email" required />
        <Field label="Contraseña (mínimo 8 caracteres)" name="password" type="password" required />
      </ActionForm>
    </AuthCard>
  );
}
