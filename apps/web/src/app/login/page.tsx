import Link from "next/link";
import { AuthCard } from "@/components/AuthCard";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/Field";
import { loginAction } from "@/lib/actions";

export default function LoginPage() {
  return (
    <AuthCard
      title="Entrar en tu consulta"
      footer={
        <>
          ¿No tienes cuenta? <Link className="btn-link" href="/registro">Crear cuenta</Link>
          <span className="mt-2 block">
            ¿Eres paciente? <a className="btn-link" href="/app">Entra en tu app</a>
          </span>
        </>
      }
    >
      <ActionForm action={loginAction} submitLabel="Entrar" className="space-y-3">
        <Field label="Email" name="email" type="email" required />
        <Field label="Contraseña" name="password" type="password" required />
      </ActionForm>
    </AuthCard>
  );
}
