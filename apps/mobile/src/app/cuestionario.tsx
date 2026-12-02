import { useCallback, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useAuth } from "@/lib/auth";
import type { QuestionnaireResponse } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { Button, Card, ErrorText, Input, Loading, Muted, s } from "@/components/ui";
import { colors } from "@/lib/theme";

export default function Questionnaire() {
  const { api, refreshMe } = useAuth();
  const loader = useCallback(() => api<QuestionnaireResponse>("/api/mobile/questionnaire"), [api]);
  const { data, error: loadError } = useLoad(loader);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!consent) return setError("Para continuar tienes que aceptar el tratamiento de tus datos");
    setBusy(true);
    setError(null);
    try {
      await api("/api/mobile/questionnaire", { method: "POST", body: { consent: true, answers } });
      await refreshMe();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(false);
    }
  }

  if (!data) return loadError ? <ErrorText>{loadError}</ErrorText> : <Loading />;
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Muted>Antes de empezar, cuéntale a tu nutricionista un poco sobre ti. Puedes dejar en blanco lo que prefieras hablar en consulta.</Muted>
      <Card>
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
      <Button title={busy ? "Enviando…" : "Enviar y empezar"} onPress={submit} disabled={busy} />
    </ScrollView>
  );
}
