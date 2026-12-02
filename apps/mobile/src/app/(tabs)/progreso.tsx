import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { bmi, bmiCategory } from "@nutriapp/core";
import { useAuth } from "@/lib/auth";
import type { LabSummary, Measurement } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { Button, Card, ErrorText, Input, Loading, Muted, s, Title } from "@/components/ui";
import { colors, fmt } from "@/lib/theme";

export default function ProgressScreen() {
  const { api, me } = useAuth();
  const loader = useCallback(async () => {
    const [m, l] = await Promise.all([
      api<{ measurements: Measurement[] }>("/api/mobile/measurements"),
      api<{ labs: LabSummary[] }>("/api/mobile/labs"),
    ]);
    return { measurements: m.measurements, labs: l.labs };
  }, [api]);
  const { data, error, loading, reload } = useLoad(loader);
  const [weight, setWeight] = useState("");
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  async function save() {
    const w = Number(weight.replace(",", "."));
    if (!(w > 20 && w < 400)) return setSaveError("Escribe un peso válido en kg");
    setBusy(true);
    setSaveError(null);
    try {
      await api("/api/mobile/measurements", { method: "POST", body: { weightKg: w } });
      setWeight("");
      await reload();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(false);
    }
  }

  if (!data) return error ? <View style={s.content}><ErrorText>{error}</ErrorText></View> : <Loading />;
  const weights = data.measurements.filter((m) => m.weightKg !== null);
  const first = weights[0]?.weightKg ?? null;
  const last = weights.at(-1)?.weightKg ?? null;
  const diff = first !== null && last !== null ? Math.round((last - first) * 10) / 10 : null;
  const recent = weights.slice(-10);
  const min = Math.min(...recent.map((m) => m.weightKg!));
  const max = Math.max(...recent.map((m) => m.weightKg!));

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}>
      <Card>
        <Title>Peso actual</Title>
        {last === null ? (
          <Muted>Aún no hay registros de peso.</Muted>
        ) : (
          <>
            <Text style={{ fontSize: 32, fontWeight: "700", color: colors.text }}>{fmt(last)} kg</Text>
            {diff !== null && weights.length > 1 && (
              <Text style={{ color: diff <= 0 ? colors.brandDark : colors.amber }}>
                {diff > 0 ? "+" : ""}
                {fmt(diff)} kg desde el {new Date(weights[0].date + "T00:00:00").toLocaleDateString("es-ES", { day: "numeric", month: "short" })}
              </Text>
            )}
            {me?.heightCm ? (
              <Muted>
                IMC {fmt(bmi(last, me.heightCm))} · {bmiCategory(bmi(last, me.heightCm))}
              </Muted>
            ) : null}
          </>
        )}
      </Card>

      {recent.length > 1 && (
        <Card>
          <Title>Últimos registros</Title>
          <View style={{ flexDirection: "row", alignItems: "flex-end", height: 120, gap: 6 }}>
            {recent.map((m) => {
              const h = max === min ? 60 : 20 + ((m.weightKg! - min) / (max - min)) * 80;
              return (
                <View key={m.id} style={{ flex: 1, alignItems: "center" }}>
                  <Text style={{ fontSize: 9, color: colors.muted }}>{fmt(m.weightKg!)}</Text>
                  <View style={{ width: "70%", height: h, backgroundColor: colors.brand, borderRadius: 4 }} />
                  <Text style={{ fontSize: 9, color: colors.muted, marginTop: 2 }}>
                    {new Date(m.date + "T00:00:00").toLocaleDateString("es-ES", { day: "numeric", month: "numeric" })}
                  </Text>
                </View>
              );
            })}
          </View>
        </Card>
      )}

      <Card>
        <Title>Registrar mi peso de hoy</Title>
        <Input value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder="Ej.: 72,5" />
        <ErrorText>{saveError}</ErrorText>
        <Button title={busy ? "Guardando…" : "Guardar peso"} onPress={save} disabled={busy || !weight} />
        <Text style={{ marginTop: 8, fontSize: 12, color: colors.muted }}>Pésate en ayunas y a la misma hora para comparar mejor.</Text>
      </Card>

      {data.labs.length > 0 && (
        <Card>
          <Title>Mis analíticas</Title>
          {data.labs.map((l) => (
            <View key={l.id} style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
              <View style={s.row}>
                <Text style={{ flex: 1, color: colors.text }}>{l.label}</Text>
                <Text style={{ fontWeight: "700", color: l.last.flag === "normal" ? colors.brandDark : colors.amber }}>
                  {fmt(l.last.value)} {l.unit}
                </Text>
              </View>
              <Text style={{ fontSize: 12, color: colors.muted }}>
                {new Date(l.last.date + "T00:00:00").toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })} · referencia {l.range}
                {l.history.length > 1 ? ` · anterior ${fmt(l.history[l.history.length - 2].value)}` : ""}
              </Text>
            </View>
          ))}
        </Card>
      )}
    </ScrollView>
  );
}
