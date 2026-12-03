import { useCallback, useState } from "react";
import { Linking, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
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
      {me?.energy && (
        <Card>
          <Muted>Tus calorías del día{me.energy.goal ? ` · ${me.energy.goal}` : ""}</Muted>
          <Text style={{ fontSize: 26, fontWeight: "700", color: colors.brandDark }}>{me.energy.targetKcal.toLocaleString("es-ES")} kcal</Text>
          <Muted>
            Gasto en reposo {me.energy.restingKcal.toLocaleString("es-ES")} kcal · con tu actividad {me.energy.totalKcal.toLocaleString("es-ES")} kcal
          </Muted>
        </Card>
      )}
      {next && (
        <Card style={{ backgroundColor: colors.brandLight, borderColor: colors.brandLight }}>
          <Text style={{ fontWeight: "600", color: colors.brandDark }}>Próxima cita</Text>
          <Text style={{ color: colors.text, marginTop: 2 }}>
            {new Date(next.startsAt).toLocaleString("es-ES", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}
            {" · "}
            {next.kind === "online" ? "Online" : "Presencial"}
          </Text>
          {next.videoUrl ? (
            <Text accessibilityRole="link" onPress={() => Linking.openURL(next.videoUrl!)} style={{ color: colors.brandDark, fontWeight: "700", marginTop: 6 }}>
              Entrar a la videollamada
            </Text>
          ) : null}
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
                <PlanItem key={it.id} item={it} />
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

type Item = NonNullable<PlanResponse["meals"]>[number]["items"][number];

function PlanItem({ item }: { item: Item }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border }}>
      <View style={s.row}>
        <Text style={{ flex: 1, color: colors.text }}>{item.name}</Text>
        <Text style={{ fontWeight: "600", color: colors.text }}>{fmt(item.grams)} g</Text>
      </View>
      {item.swaps.length > 0 && (
        <Pressable onPress={() => setOpen(!open)} accessibilityRole="button">
          <Text style={{ fontSize: 12, color: colors.brandDark, marginTop: 2 }}>{open ? "Ocultar cambios" : "Cambiar por…"}</Text>
        </Pressable>
      )}
      {open &&
        item.swaps.map((sw) => (
          <Text key={sw.foodId} style={{ fontSize: 13, color: colors.muted, marginLeft: 8, marginTop: 2 }}>
            • {sw.name}: {fmt(sw.grams)} g
          </Text>
        ))}
    </View>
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
