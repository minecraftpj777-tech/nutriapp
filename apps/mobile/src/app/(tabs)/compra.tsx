import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { formatGrams } from "@nutriapp/core";
import { useAuth } from "@/lib/auth";
import type { PlanResponse } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { Card, ErrorText, Loading, Muted, s } from "@/components/ui";
import { colors } from "@/lib/theme";

const DAYS = [3, 7, 14];

export default function ShoppingScreen() {
  const { api } = useAuth();
  const loader = useCallback(() => api<PlanResponse>("/api/mobile/plan"), [api]);
  const { data, error, loading, reload } = useLoad(loader);
  const [days, setDays] = useState(7);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  if (!data) return error ? <View style={s.content}><ErrorText>{error}</ErrorText></View> : <Loading />;
  // La API devuelve cantidades para 7 días; se reescala a los días elegidos.
  const list = (data.shopping ?? []).map((i) => ({ ...i, grams: Math.round((i.grams / 7) * days) }));

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {DAYS.map((d) => (
          <Pressable
            key={d}
            onPress={() => setDays(d)}
            style={{
              paddingVertical: 8,
              paddingHorizontal: 14,
              borderRadius: 20,
              backgroundColor: d === days ? colors.brand : colors.card,
              borderWidth: 1,
              borderColor: d === days ? colors.brand : colors.border,
            }}
          >
            <Text style={{ color: d === days ? "#fff" : colors.text, fontWeight: "600" }}>{d} días</Text>
          </Pressable>
        ))}
      </View>
      {list.length === 0 ? (
        <Card>
          <Muted>Cuando tengas un plan activo, aquí verás la lista de la compra.</Muted>
        </Card>
      ) : (
        <Card>
          {list.map((i) => {
            const key = String(i.foodId);
            const on = checked[key];
            return (
              <Pressable
                key={key}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: !!on }}
                onPress={() => setChecked((c) => ({ ...c, [key]: !c[key] }))}
                style={[s.row, { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }]}
              >
                <Text style={{ flex: 1, color: on ? colors.muted : colors.text, textDecorationLine: on ? "line-through" : "none" }}>
                  {on ? "✓ " : ""}
                  {i.name}
                </Text>
                <Text style={{ fontWeight: "600", color: on ? colors.muted : colors.text }}>{formatGrams(i.grams)}</Text>
              </Pressable>
            );
          })}
          <Text style={{ marginTop: 8, fontSize: 12, color: colors.muted }}>Cantidades en crudo y en peso comestible.</Text>
        </Card>
      )}
    </ScrollView>
  );
}
