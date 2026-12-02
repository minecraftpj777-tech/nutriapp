import { useCallback } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { energySplit } from "@nutriapp/core";
import { useAuth } from "@/lib/auth";
import type { Appointment, PlanResponse } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { Card, ErrorText, Loading, Muted, s, Title } from "@/components/ui";
import { colors, fmt } from "@/lib/theme";

export default function PlanScreen() {
  const { api, me } = useAuth();
  const loader = useCallback(async () => {
    const [plan, appts] = await Promise.all([
      api<PlanResponse>("/api/mobile/plan"),
      api<{ appointments: Appointment[] }>("/api/mobile/appointments"),
    ]);
    return { plan, next: appts.appointments[0] ?? null };
  }, [api]);
  const { data, error, loading, reload } = useLoad(loader);

  if (!data) return error ? <View style={s.content}><ErrorText>{error}</ErrorText></View> : <Loading />;
  const { plan, next } = data;

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}>
      <Text style={{ fontSize: 22, fontWeight: "700", color: colors.text }}>Hola, {me?.name.split(" ")[0] ?? ""}</Text>
      {next && (
        <Card style={{ backgroundColor: colors.brandLight, borderColor: colors.brandLight }}>
          <Text style={{ fontWeight: "600", color: colors.brandDark }}>Próxima cita</Text>
          <Text style={{ color: colors.text, marginTop: 2 }}>
            {new Date(next.startsAt).toLocaleString("es-ES", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}
            {" · "}
            {next.kind === "online" ? "Online" : "Presencial"}
          </Text>
        </Card>
      )}
      {!plan.plan ? (
        <Card>
          <Title>Tu plan aún no está listo</Title>
          <Muted>{me?.nutritionist ?? "Tu nutricionista"} te lo enviará pronto. Aparecerá aquí automáticamente.</Muted>
        </Card>
      ) : (
        <>
          <Card>
            <Title>{plan.plan.title}</Title>
            <DaySummary day={plan.day!} />
          </Card>
          {plan.meals!.map((m) => (
            <Card key={m.id}>
              <View style={s.row}>
                <Text style={{ fontSize: 16, fontWeight: "600" }}>{m.label}</Text>
                {m.totals && <Text style={{ color: colors.muted, fontSize: 13 }}>{m.totals.kcal} kcal</Text>}
              </View>
              {m.totals && (
                <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 8 }}>
                  Proteínas {fmt(m.totals.protein)} g · Hidratos {fmt(m.totals.carbs)} g · Grasas {fmt(m.totals.fat)} g
                </Text>
              )}
              {m.items.map((it) => (
                <View key={it.id} style={[s.row, { paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border }]}>
                  <Text style={{ flex: 1, color: colors.text }}>{it.name}</Text>
                  <Text style={{ fontWeight: "600", color: colors.text }}>{fmt(it.grams)} g</Text>
                </View>
              ))}
            </Card>
          ))}
          {plan.plan.notes ? (
            <Card>
              <Title>Indicaciones</Title>
              <Text style={{ color: colors.text }}>{plan.plan.notes}</Text>
            </Card>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

function DaySummary({ day }: { day: NonNullable<PlanResponse["day"]> }) {
  const split = energySplit(day);
  const items = [
    { label: "Energía", value: `${day.kcal} kcal` },
    { label: "Proteínas", value: `${fmt(day.protein)} g`, pct: split.proteinPct },
    { label: "Hidratos", value: `${fmt(day.carbs)} g`, pct: split.carbsPct },
    { label: "Grasas", value: `${fmt(day.fat)} g`, pct: split.fatPct },
  ];
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 4 }}>
      {items.map((i) => (
        <View key={i.label} style={{ alignItems: "center" }}>
          <Text style={{ fontSize: 16, fontWeight: "700", color: colors.text }}>{i.value}</Text>
          <Text style={{ fontSize: 11, color: colors.muted }}>
            {i.label}
            {i.pct !== undefined ? ` · ${i.pct} %` : ""}
          </Text>
        </View>
      ))}
    </View>
  );
}
