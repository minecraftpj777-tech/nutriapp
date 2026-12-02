// Marcadores de analítica habituales en consulta de nutrición.
// Los rangos de referencia son orientativos para adultos; cada laboratorio da los suyos.

export interface LabMarker {
  id: string;
  label: string;
  unit: string;
  low?: number;
  high?: number;
}

export const LAB_MARKERS: LabMarker[] = [
  { id: "glucosa", label: "Glucosa en ayunas", unit: "mg/dL", low: 70, high: 100 },
  { id: "hba1c", label: "Hemoglobina glicosilada (HbA1c)", unit: "%", high: 5.7 },
  { id: "colesterol_total", label: "Colesterol total", unit: "mg/dL", high: 200 },
  { id: "ldl", label: "Colesterol LDL", unit: "mg/dL", high: 130 },
  { id: "hdl", label: "Colesterol HDL", unit: "mg/dL", low: 40 },
  { id: "trigliceridos", label: "Triglicéridos", unit: "mg/dL", high: 150 },
  { id: "hierro", label: "Hierro sérico", unit: "µg/dL", low: 60, high: 170 },
  { id: "ferritina", label: "Ferritina", unit: "ng/mL", low: 30, high: 300 },
  { id: "hemoglobina", label: "Hemoglobina", unit: "g/dL", low: 12, high: 17.5 },
  { id: "vitamina_d", label: "Vitamina D (25-OH)", unit: "ng/mL", low: 30, high: 100 },
  { id: "vitamina_b12", label: "Vitamina B12", unit: "pg/mL", low: 200, high: 900 },
  { id: "tsh", label: "TSH", unit: "mUI/L", low: 0.4, high: 4.0 },
  { id: "acido_urico", label: "Ácido úrico", unit: "mg/dL", high: 7 },
  { id: "creatinina", label: "Creatinina", unit: "mg/dL", low: 0.5, high: 1.2 },
];

export function labMarker(id: string): LabMarker | undefined {
  return LAB_MARKERS.find((m) => m.id === id);
}

export type LabFlag = "bajo" | "normal" | "alto";

export function labFlag(marker: LabMarker, value: number): LabFlag {
  if (marker.low !== undefined && value < marker.low) return "bajo";
  if (marker.high !== undefined && value > marker.high) return "alto";
  return "normal";
}

export function labRangeText(m: LabMarker): string {
  if (m.low !== undefined && m.high !== undefined) return `${m.low}–${m.high} ${m.unit}`;
  if (m.low !== undefined) return `> ${m.low} ${m.unit}`;
  if (m.high !== undefined) return `< ${m.high} ${m.unit}`;
  return m.unit;
}
