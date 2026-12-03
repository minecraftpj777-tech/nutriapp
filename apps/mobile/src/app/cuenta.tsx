import { useCallback, useEffect, useState } from "react";
import { Linking, ScrollView, Switch, Text, View } from "react-native";
import { mealLabel } from "@nutriapp/core";
import { useAuth } from "@/lib/auth";
import type { Appointment, PlanResponse } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { applyReminders, loadReminders, remindersSupported, type ReminderSettings } from "@/lib/reminders";
import { Button, Card, ErrorText, Input, Muted, s, Title } from "@/components/ui";
import { colors } from "@/lib/theme";
import { InstallHint } from "@/components/InstallHint";

export default function AccountScreen() {
  const { me, api, logout } = useAuth();
  const loader = useCallback(async () => {
    const [a, p] = await Promise.all([
      api<{ appointments: Appointment[] }>("/api/mobile/appointments"),
      api<PlanResponse>("/api/mobile/plan"),
    ]);
    return { appointments: a.appointments, meals: (p.meals ?? []).map((m) => m.id) };
  }, [api]);
  const { data, error } = useLoad(loader);
  const [rem, setRem] = useState<ReminderSettings | null>(null);
  const [remMsg, setRemMsg] = useState<string | null>(null);
  const [remOk, setRemOk] = useState(false);

  useEffect(() => {
    loadReminders().then(setRem);
  }, []);

  async function save(next: ReminderSettings) {
    setRem(next);
    setRemOk(false);
    const err = await applyReminders(next, data?.meals ?? []);
    setRemMsg(err);
    if (err && next.enabled) setRem({ ...next, enabled: false });
    if (!err) setRemOk(true);
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Card>
        <Title>{me?.name}</Title>
        <Muted>{me?.email}</Muted>
        {me?.nutritionist && <Text style={{ marginTop: 8, color: colors.text }}>Tu nutricionista: {me.nutritionist}</Text>}
        {me?.goal && <Text style={{ color: colors.text }}>Objetivo: {me.goal}</Text>}
      </Card>

      <Card>
        <Title>Mis próximas citas</Title>
        <ErrorText>{error}</ErrorText>
        {data && data.appointments.length === 0 && <Muted>No tienes citas programadas.</Muted>}
        {data?.appointments.map((a) => (
          <View key={a.id} style={{ paddingVertical: 6 }}>
            <Text style={{ color: colors.text }}>
              {new Date(a.startsAt).toLocaleString("es-ES", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
              {" · "}
              {a.kind === "online" ? "Online" : "Presencial"} · {a.durationMin} min
            </Text>
            {a.videoUrl ? (
              <Text accessibilityRole="link" onPress={() => Linking.openURL(a.videoUrl!)} style={{ color: colors.brandDark, fontWeight: "600" }}>
                Entrar a la videollamada
              </Text>
            ) : null}
          </View>
        ))}
      </Card>

      <InstallHint />

      {remindersSupported && rem && data && (
        <Card>
          <View style={s.row}>
            <Title>Recordatorios de comidas</Title>
            <Switch
              value={rem.enabled}
              onValueChange={(v) => save({ ...rem, enabled: v })}
              trackColor={{ true: colors.brand, false: colors.border }}
              accessibilityLabel="Activar recordatorios de comidas"
            />
          </View>
          {data.meals.length === 0 ? (
            <Muted>Se activan cuando tengas un plan.</Muted>
          ) : (
            <>
              {data.meals.map((m) => (
                <View key={m} style={[s.row, { gap: 12 }]}>
                  <Text style={{ flex: 1, color: colors.text }}>{mealLabel(m)}</Text>
                  <View style={{ width: 90 }}>
                    <Input
                      value={rem.times[m]}
                      onChangeText={(t) => setRem({ ...rem, times: { ...rem.times, [m]: t } })}
                      placeholder="HH:MM"
                      maxLength={5}
                      keyboardType="numbers-and-punctuation"
                    />
                  </View>
                </View>
              ))}
              <Button variant="secondary" title="Guardar horas" onPress={() => save(rem)} />
            </>
          )}
          <ErrorText>{remMsg}</ErrorText>
          {remOk && !remMsg && <Text style={{ color: colors.brandDark, marginTop: 6 }}>{rem.enabled ? "Recordatorios activados" : "Recordatorios desactivados"}</Text>}
        </Card>
      )}

      <Button variant="secondary" title="Cerrar sesión" onPress={logout} />
    </ScrollView>
  );
}
