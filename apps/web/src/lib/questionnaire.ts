// Cuestionario inicial que el cliente rellena en la app (compartido con la API móvil).
export const QUESTIONS = [
  { id: "motivo", label: "¿Cuál es el motivo de tu consulta y qué te gustaría conseguir?" },
  { id: "salud", label: "¿Tienes alguna enfermedad o problema de salud diagnosticado?" },
  { id: "alergias", label: "¿Tienes alergias o intolerancias alimentarias?" },
  { id: "medicacion", label: "¿Tomas medicación o suplementos? ¿Cuáles?" },
  { id: "dieta", label: "¿Sigues algún tipo de alimentación (vegetariana, vegana, sin gluten…)?" },
  { id: "no_gusta", label: "¿Qué alimentos no te gustan o no quieres incluir?" },
  { id: "horarios", label: "Describe tus horarios habituales de comidas y de trabajo" },
  { id: "actividad", label: "¿Qué actividad física haces y cuántas veces por semana?" },
  { id: "sueno", label: "¿Cuántas horas duermes de media y cómo descansas?" },
  { id: "agua", label: "¿Cuánta agua bebes al día aproximadamente?" },
] as const;

export const CONSENT_TEXT =
  "Acepto que mi nutricionista trate mis datos personales y de salud con la finalidad de prestarme el servicio de " +
  "asesoramiento nutricional, conforme al Reglamento (UE) 2016/679 (RGPD). Puedo ejercer mis derechos de acceso, " +
  "rectificación, supresión, oposición, limitación y portabilidad contactando con mi nutricionista.";
