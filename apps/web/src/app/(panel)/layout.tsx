import Link from "next/link";
import { requireNutritionist } from "@/lib/auth";
import { logoutAction } from "@/lib/actions";

const NAV = [
  { href: "/panel", label: "Inicio" },
  { href: "/pacientes", label: "Pacientes" },
  { href: "/agenda", label: "Agenda" },
  { href: "/mensajes", label: "Mensajes" },
  { href: "/alimentos", label: "Alimentos" },
  { href: "/facturacion", label: "Facturación" },
  { href: "/ajustes", label: "Ajustes" },
];

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const me = await requireNutritionist();
  return (
    <div className="flex min-h-screen">
      <aside className="flex w-56 print:hidden shrink-0 flex-col border-r border-slate-200 bg-white p-4">
        <Link href="/panel" className="mb-6 text-xl font-bold text-brand-700">
          NutriApp
        </Link>
        <nav className="flex flex-col gap-1">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-brand-50">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto border-t border-slate-200 pt-4 text-sm">
          <p className="font-medium">{me.name}</p>
          <p className="truncate text-xs text-slate-500">{me.email}</p>
          <form action={logoutAction}>
            <button className="btn-link mt-2">Cerrar sesión</button>
          </form>
        </div>
      </aside>
      <main className="flex-1 overflow-x-auto p-8 print:p-0">{children}</main>
    </div>
  );
}
