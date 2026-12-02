import { useCallback } from "react";
import { ScrollView, Text } from "react-native";
import { useAuth } from "@/lib/auth";
import type { Appointment } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { Button, Card, ErrorText, Muted, s, Title } from "@/components/ui";
import { colors } from "@/lib/theme";

export default function AccountScreen() {
  const { me, api, logout } = useAuth();
  const loader = useCallback(() => api<{ appointments: Appointment[] }>("/api/mobile/appointments"), [api]);
  const { data, error } = useLoad(loader);

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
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
          <Text key={a.id} style={{ paddingVertical: 6, color: colors.text }}>
            {new Date(a.startsAt).toLocaleString("es-ES", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
            {" · "}
            {a.kind === "online" ? "Online" : "Presencial"} · {a.durationMin} min
          </Text>
        ))}
      </Card>
      <Button variant="secondary" title="Cerrar sesión" onPress={logout} />
    </ScrollView>
  );
}
