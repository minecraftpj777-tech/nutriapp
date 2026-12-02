import Ionicons from "@expo/vector-icons/Ionicons";
import { Link, Tabs } from "expo-router";
import { Pressable } from "react-native";
import { colors } from "@/lib/theme";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

function icon(name: IconName) {
  function TabIcon({ focused, size }: { focused: boolean; size: number }) {
    return <Ionicons name={name} size={size} color={focused ? colors.brand : colors.muted} />;
  }
  return TabIcon;
}

function AccountButton() {
  return (
    <Link href="/cuenta" asChild>
      <Pressable accessibilityLabel="Mi cuenta" style={{ paddingHorizontal: 16 }}>
        <Ionicons name="person-circle-outline" size={26} color={colors.brandDark} />
      </Pressable>
    </Link>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.muted,
        headerRight: () => <AccountButton />,
        headerTitleStyle: { fontWeight: "600" },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Mi plan", tabBarIcon: icon("restaurant-outline") }} />
      <Tabs.Screen name="compra" options={{ title: "Compra", tabBarIcon: icon("cart-outline") }} />
      <Tabs.Screen name="diario" options={{ title: "Diario", tabBarIcon: icon("journal-outline") }} />
      <Tabs.Screen name="progreso" options={{ title: "Progreso", tabBarIcon: icon("trending-down-outline") }} />
      <Tabs.Screen name="chat" options={{ title: "Chat", tabBarIcon: icon("chatbubbles-outline") }} />
    </Tabs>
  );
}
