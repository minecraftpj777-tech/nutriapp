"use client";

import { useState, useSyncExternalStore } from "react";

const noop = () => () => {};

/** Enlace a la app web del cliente con un mensaje listo para copiar y enviarle. */
export function ClientAppLink({ code, connected }: { code: string; connected: boolean }) {
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const [copied, setCopied] = useState(false);
  const url = `${origin}/app`;
  const message = connected
    ? `Tu plan está en NutriApp: ${url}`
    : `¡Hola! Tu plan de alimentación está en NutriApp. Abre ${url} en el móvil, toca «Crear cuenta con mi código» y usa el código ${code}. Después puedes añadirla a tu pantalla de inicio para tenerla como una app.`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="mt-2 space-y-2 text-xs text-slate-600">
      <p>
        El cliente no tiene que instalar nada: abre{" "}
        <a className="btn-link break-all" href="/app" target="_blank" rel="noopener noreferrer">
          {origin ? url : "/app"}
        </a>{" "}
        en el navegador del móvil y puede añadirla a su pantalla de inicio.
      </p>
      <button type="button" className="btn-secondary text-xs" onClick={copy}>
        {copied ? "Mensaje copiado" : "Copiar mensaje para el cliente"}
      </button>
    </div>
  );
}
