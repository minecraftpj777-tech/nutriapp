import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { MEAL_TYPES, mealLabel } from "@nutriapp/core";
import { useAuth } from "@/lib/auth";
import type { Log } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { Button, Card, ErrorText, Input, Loading, Muted, s, Title } from "@/components/ui";
import { colors, fmt } from "@/lib/theme";

const WATER_GOAL_ML = 2000;

export default function DiaryScreen() {
  const { api } = useAuth();
  const loader = useCallback(() => api<{ date: string; logs: Log[] }>("/api/mobile/logs"), [api]);
  const { data, error, loading, reload } = useLoad(loader);
  const [mealType, setMealType] = useState<string>("desayuno");
  const [note, setNote] = useState("");
  const [habit, setHabit] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function add(body: Record<string, unknown>, after?: () => void) {
    setBusy(true);
    setActionError(null);
    try {
      await api("/api/mobile/logs", { method: "POST", body });
      after?.();
      await reload();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(false);
    }
  }

  if (!data) return error ? <View style={s.content}><ErrorText>{error}</ErrorText></View> : <Loading />;
  const water = data.logs.filter((l) => l.kind === "agua").reduce((sum, l) => sum + (l.value ?? 0), 0);
  const meals = data.logs.filter((l) => l.kind === "comida");
  const habits = data.logs.filter((l) => l.kind === "habito");
  const pct = Math.min(100, Math.round((water / WATER_GOAL_ML) * 100));

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}>
      <Muted>Hoy, {new Date(data.date + "T00:00:00").toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}</Muted>
      <ErrorText>{actionError}</ErrorText>
      <Card>
        <View style={s.row}>
          <Title>Agua</Title>
          <Text style={{ color: colors.muted }}>{fmt(water / 1000)} de {fmt(WATER_GOAL_ML / 1000)} L</Text>
        </View>
        <View style={{ height: 10, backgroundColor: colors.border, borderRadius: 5, overflow: "hidden", marginBottom: 12 }}>
          <View style={{ width: `${pct}%`, height: "100%", backgroundColor: "#0ea5e9" }} />
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {[250, 500].map((ml) => (
            <View key={ml} style={{ flex: 1 }}>
              <Button variant="secondary" title={`+ ${ml} ml`} disabled={busy} onPress={() => add({ kind: "agua", value: ml })} />
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <Title>¿Qué has comido?</Title>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
          {MEAL_TYPES.map((m) => (
            <Pressable
              key={m.id}
              onPress={() => setMealType(m.id)}
              style={{
                paddingVertical: 6,
                paddingHorizontal: 10,
                borderRadius: 16,
                backgroundColor: mealType === m.id ? colors.brand : colors.bg,
                borderWidth: 1,
                borderColor: mealType === m.id ? colors.brand : colors.border,
              }}
            >
              <Text style={{ fontSize: 12, color: mealType === m.id ? "#fff" : colors.text }}>{m.label}</Text>
            </Pressable>
          ))}
        </View>
        <Input value={note} onChangeText={setNote} placeholder="Ej.: tortilla francesa con ensalada" multiline />
        <Button title="Guardar comida" disabled={busy || !note.trim()} onPress={() => add({ kind: "comida", mealType, note }, () => setNote(""))} />
        {meals.map((l) => (
          <Text key={l.id} style={{ marginTop: 8, color: colors.text }}>
            <Text style={{ fontWeight: "600" }}>{mealLabel(l.mealType ?? "")}: </Text>
            {l.note}
          </Text>
        ))}
      </Card>

      <Card>
        <Title>Hábitos y sensaciones</Title>
        <Input value={habit} onChangeText={setHabit} placeholder="Ej.: 30 min caminando, dormí 7 h, poca hambre" multiline />
        <Button title="Guardar" disabled={busy || !habit.trim()} onPress={() => add({ kind: "habito", note: habit }, () => setHabit(""))} />
        {habits.map((l) => (
          <Text key={l.id} style={{ marginTop: 8, color: colors.text }}>• {l.note}</Text>
        ))}
      </Card>
    </ScrollView>
  );
}
