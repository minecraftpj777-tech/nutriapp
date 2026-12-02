import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AuthProvider, useAuth } from "@/lib/auth";
import { Loading } from "@/components/ui";
import { colors } from "@/lib/theme";

function RootNavigator() {
  const { ready, token, me } = useAuth();
  if (!ready) return <Loading />;
  const loggedIn = Boolean(token);
  const needsQuestionnaire = loggedIn && me !== null && !me.questionnaireDone;
  return (
    <Stack screenOptions={{ headerTintColor: colors.brandDark }}>
      <Stack.Protected guard={!loggedIn}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={needsQuestionnaire}>
        <Stack.Screen name="cuestionario" options={{ title: "Cuestionario inicial", headerBackVisible: false }} />
      </Stack.Protected>
      <Stack.Protected guard={loggedIn && !needsQuestionnaire}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="cuenta" options={{ title: "Mi cuenta" }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <RootNavigator />
    </AuthProvider>
  );
}
