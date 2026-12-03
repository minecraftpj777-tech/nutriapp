import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { ACTIVITY_LEVELS, DIET_RESTRICTIONS, GOALS, type Restriction } from "@nutriapp/core";
import { useAuth } from "@/lib/auth";
import type { QuestionnaireResponse } from "@/lib/api";
import { DEMO } from "@/lib/demo";
import { useLoad } from "@/lib/useLoad";
import { Button, Card, ErrorText, Input, Loading, Muted, s, Title } from "@/components/ui";
import { colors } from "@/lib/theme";

interface ProfileForm {
  name: string;
  sex: "hombre" | "mujer" | null;
  birthDate: string;
  weightKg: string;
  heightCm: string;
  activityLevel: string | null;
  goal: string | null;
  restrictions: Restriction[];
  allergies: string;
}

const EMPTY: ProfileForm = {
  name: "",
  sex: null,
  birthDate: "",
  weightKg: "",
  heightCm: "",
  activityLevel: null,
  goal: null,
  restrictions: [],
  allergies: "",
};

function Chip({ label, selected, onPress, multi }: { label: string; selected: boolean; onPress: () => void; multi?: boolean }) {
  return (
    <Pressable
      accessibilityRole={multi ? "checkbox" : "radio"}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={{
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: selected ? colors.brand : colors.border,
        backgroundColor: selected ? colors.brand : "#fff",
      }}
    >
      <Text style={{ color: selected ? "#fff" : colors.text, fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

function Choice({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={s.label}>{label}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{children}</View>
    </View>
  );
}

export default function Questionnaire() {
  const { api, refreshMe } = useAuth();
  const loader = useCallback(() => api<QuestionnaireResponse>("/api/mobile/questionnaire"), [api]);
  const { data, error: loadError } = useLoad(loader);
  const [form, setForm] = useState<ProfileForm>(EMPTY);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Si el nutricionista ya tiene algún dato, el cliente solo lo revisa.
  useEffect(() => {
    const p = data?.profile;
    if (!p) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- se rellena una sola vez al cargar
    setForm((f) => ({
      ...f,
      sex: p.sex ?? f.sex,
      birthDate: p.birthDate || f.birthDate,
      weightKg: p.weightKg ? String(p.weightKg).replace(".", ",") : f.weightKg,
      heightCm: p.heightCm ? String(Math.round(p.heightCm)) : f.heightCm,
      activityLevel: p.activityLevel && p.activityLevel in ACTIVITY_LEVELS ? p.activityLevel : f.activityLevel,
      goal: p.goal ?? f.goal,
      allergies: p.allergies || f.allergies,
    }));
  }, [data]);

  const set = <K extends keyof ProfileForm>(k: K, v: ProfileForm[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function submit() {
    if (DEMO && !form.name.trim()) return setError("Escribe tu nombre");
    if (!consent) return setError("Para continuar tienes que aceptar el tratamiento de tus datos");
    setBusy(true);
    setError(null);
    try {
      const { name, ...profile } = form;
      await api("/api/mobile/questionnaire", { method: "POST", body: { consent: true, answers, profile, ...(DEMO ? { name: name.trim() } : {}) } });
      await refreshMe();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
      setBusy(false);
    }
  }

  if (!data) return loadError ? <ErrorText>{loadError}</ErrorText> : <Loading />;
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Muted>
        Antes de empezar, cuéntanos un poco sobre ti. Con tus datos calculamos tus calorías y preparamos tu plan, tu lista de la
        compra y tu seguimiento.
      </Muted>
      <Card>
        <Title>Tus datos</Title>
        {DEMO && <Input label="¿Cómo te llamas?" value={form.name} onChangeText={(t) => set("name", t)} autoComplete="given-name" />}
        <Choice label="Sexo">
          <Chip label="Mujer" selected={form.sex === "mujer"} onPress={() => set("sex", "mujer")} />
          <Chip label="Hombre" selected={form.sex === "hombre"} onPress={() => set("sex", "hombre")} />
        </Choice>
        <Input
          label="Fecha de nacimiento"
          value={form.birthDate}
          onChangeText={(t) => set("birthDate", t)}
          placeholder="31/12/1990"
          keyboardType="numbers-and-punctuation"
          maxLength={10}
        />
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Input label="Peso (kg)" value={form.weightKg} onChangeText={(t) => set("weightKg", t)} placeholder="70,5" keyboardType="decimal-pad" maxLength={5} />
          </View>
          <View style={{ flex: 1 }}>
            <Input label="Altura (cm)" value={form.heightCm} onChangeText={(t) => set("heightCm", t)} placeholder="170" keyboardType="number-pad" maxLength={3} />
          </View>
        </View>
        <Choice label="¿Cuánto te mueves?">
          {Object.entries(ACTIVITY_LEVELS).map(([id, a]) => (
            <Chip key={id} label={a.label} selected={form.activityLevel === id} onPress={() => set("activityLevel", id)} />
          ))}
        </Choice>
        <Choice label="¿Qué quieres conseguir?">
          {Object.entries(GOALS).map(([id, g]) => (
            <Chip key={id} label={g.label} selected={form.goal === id} onPress={() => set("goal", id)} />
          ))}
        </Choice>
        <Choice label="Tu alimentación (elige las que quieras)">
          {(Object.keys(DIET_RESTRICTIONS) as Restriction[]).map((id) => (
            <Chip
              key={id}
              multi
              label={DIET_RESTRICTIONS[id].label}
              selected={form.restrictions.includes(id)}
              onPress={() =>
                set("restrictions", form.restrictions.includes(id) ? form.restrictions.filter((r) => r !== id) : [...form.restrictions, id])
              }
            />
          ))}
        </Choice>
        <Input label="Alergias o intolerancias" value={form.allergies} onChangeText={(t) => set("allergies", t)} placeholder="Ninguna" />
      </Card>
      <Card>
        <Title>Un poco más sobre ti</Title>
        <Muted>Opcional. Deja en blanco lo que prefieras hablar en consulta.</Muted>
        <View style={{ height: 10 }} />
        {data.questions.map((q) => (
          <Input
            key={q.id}
            label={q.label}
            multiline
            value={answers[q.id] ?? ""}
            onChangeText={(t) => setAnswers((a) => ({ ...a, [q.id]: t }))}
            style={{ minHeight: 60, textAlignVertical: "top" }}
          />
        ))}
      </Card>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: consent }} onPress={() => setConsent(!consent)}>
        <Card style={{ flexDirection: "row", gap: 12 }}>
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: 6,
              borderWidth: 2,
              borderColor: colors.brand,
              backgroundColor: consent ? colors.brand : "transparent",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {consent && <Text style={{ color: "#fff", fontWeight: "700" }}>✓</Text>}
          </View>
          <Text style={{ flex: 1, fontSize: 13, color: colors.text }}>{data.consentText}</Text>
        </Card>
      </Pressable>
      <ErrorText>{error}</ErrorText>
      <Button title={busy ? "Preparando tu plan…" : "Crear mi plan"} onPress={submit} disabled={busy} />
    </ScrollView>
  );
}
