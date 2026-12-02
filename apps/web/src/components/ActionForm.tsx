"use client";

import { useActionState, useEffect, useRef } from "react";
import type { FormState } from "@/lib/actions";

type Action = (state: FormState, fd: FormData) => Promise<FormState>;

/** Formulario que muestra errores/confirmaciones de una server action y se limpia al guardar si resetOnOk. */
export function ActionForm({
  action,
  children,
  className,
  submitLabel = "Guardar",
  resetOnOk = false,
  encType,
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
  submitLabel?: string;
  resetOnOk?: boolean;
  encType?: "multipart/form-data";
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnOk) ref.current?.reset();
  }, [state, resetOnOk]);
  return (
    <form ref={ref} action={formAction} className={className} encType={encType}>
      {children}
      <div className="mt-4 flex items-center gap-3">
        <button className="btn" disabled={pending}>
          {pending ? "Guardando…" : submitLabel}
        </button>
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
        {state?.ok && <p className="text-sm text-brand-700">{state.ok}</p>}
      </div>
    </form>
  );
}
