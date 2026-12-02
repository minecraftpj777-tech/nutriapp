// Cálculos de facturación en céntimos (enteros) para evitar errores de coma flotante.

/** Convierte "45,50" o "45.5" a céntimos (4550). Devuelve NaN si no es válido. */
export function parseEuros(input: string): number {
  const s = input.trim().replace(/\s|€/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
  const [ent, dec = ""] = s.split(".");
  return Number(ent) * 100 + Number((dec + "00").slice(0, 2));
}

/** Total con IVA a partir de la base en céntimos, redondeado al céntimo. */
export function totalWithVat(baseCents: number, vatPct: number): { vatCents: number; totalCents: number } {
  const vatCents = Math.round((baseCents * vatPct) / 100);
  return { vatCents, totalCents: baseCents + vatCents };
}

export function formatEuros(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const ent = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sign}${ent},${String(abs % 100).padStart(2, "0")} €`;
}

/** Siguiente número de factura correlativo por año: "2026-0001", "2026-0002"… */
export function nextInvoiceNumber(year: number, existing: string[]): string {
  const prefix = `${year}-`;
  let max = 0;
  for (const n of existing) {
    if (!n.startsWith(prefix)) continue;
    const k = Number(n.slice(prefix.length));
    if (Number.isInteger(k) && k > max) max = k;
  }
  return `${prefix}${String(max + 1).padStart(4, "0")}`;
}
