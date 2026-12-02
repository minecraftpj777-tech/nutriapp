"use client";

import { useMemo, useState } from "react";

export interface PickFood {
  id: number;
  name: string;
  category: string;
  kcal: number;
}

function normalize(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Buscador de alimentos: escribe y elige; guarda el id en un input oculto "foodId". */
export function FoodPicker({ foods }: { foods: PickFood[] }) {
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<PickFood | null>(null);
  const results = useMemo(() => {
    const n = normalize(q.trim());
    if (!n) return [];
    return foods.filter((f) => normalize(f.name).includes(n)).slice(0, 12);
  }, [q, foods]);

  return (
    <div className="relative">
      <span className="label">Alimento</span>
      <input type="hidden" name="foodId" value={selected?.id ?? ""} />
      <input
        className="input"
        value={selected ? selected.name : q}
        onChange={(e) => {
          setSelected(null);
          setQ(e.target.value);
        }}
        placeholder="Busca un alimento…"
        autoComplete="off"
      />
      {!selected && results.length > 0 && (
        <ul className="absolute z-10 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
          {results.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                className="flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-brand-50"
                onClick={() => setSelected(f)}
              >
                <span>{f.name}</span>
                <span className="text-xs text-slate-500">
                  {f.category} · {Math.round(f.kcal)} kcal/100 g
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
