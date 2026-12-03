import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/lib/auth";
import { Button, Card, ErrorText, Input, Muted, s } from "@/components/ui";
import { colors } from "@/lib/theme";
import { InstallHint } from "@/components/InstallHint";
import { DEMO, DEMO_EMAIL, DEMO_PASSWORD } from "@/lib/demo";

export default function Login() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    if (!email.trim() || !password) return setError("Escribe tu email y contraseña");
    if (mode === "register" && code.trim().length !== 8) return setError("El código tiene 8 caracteres");
    if (mode === "register" && password.length < 8) return setError("La contraseña debe tener al menos 8 caracteres");
    setBusy(true);
    try {
      if (mode === "login") await login(email.trim(), password);
      else await register(code.trim().toUpperCase(), email.trim(), password);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: 24, flexGrow: 1, justifyContent: "center" }} keyboardShouldPersistTaps="handled">
          <Text style={{ fontSize: 30, fontWeight: "700", color: colors.brandDark, textAlign: "center", marginBottom: 6 }}>NutriApp</Text>
          <Text style={{ textAlign: "center", color: colors.muted, marginBottom: 24 }}>Tu plan de alimentación, siempre contigo</Text>
          {DEMO && (
            <View style={{ marginBottom: 16, padding: 14, borderRadius: 12, backgroundColor: colors.brandLight }}>
              <Text style={{ fontWeight: "600", color: colors.brandDark, marginBottom: 4 }}>Versión de demostración</Text>
              <Muted>Empiezas desde cero: rellenas tus datos y la app te prepara tu plan. No se guarda nada.</Muted>
              <View style={{ marginTop: 10 }}>
                <Button
                  title={busy ? "Un momento…" : "Empezar la demo"}
                  disabled={busy}
                  onPress={() => {
                    setMode("login");
                    setEmail(DEMO_EMAIL);
                    setPassword(DEMO_PASSWORD);
                    setError(null);
                    setBusy(true);
                    login(DEMO_EMAIL, DEMO_PASSWORD)
                      .catch((e) => setError(e instanceof Error ? e.message : "Error"))
                      .finally(() => setBusy(false));
                  }}
                />
              </View>
            </View>
          )}
          <Card>
            <Text style={{ fontSize: 18, fontWeight: "600", marginBottom: 12 }}>
              {mode === "login" ? "Entrar" : "Crear mi cuenta"}
            </Text>
            {mode === "register" && (
              <Input
                label="Código que te ha dado tu nutricionista"
                value={code}
                onChangeText={setCode}
                autoCapitalize="characters"
                maxLength={8}
                placeholder="ABCD2345"
              />
            )}
            <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
            <Input label="Contraseña" value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === "login" ? "password" : "new-password"} />
            <ErrorText>{error}</ErrorText>
            <Button title={busy ? "Un momento…" : mode === "login" ? "Entrar" : "Crear cuenta"} onPress={submit} disabled={busy} />
          </Card>
          <View style={{ marginTop: 16, alignItems: "center" }}>
            <Muted>{mode === "login" ? "¿Es tu primera vez?" : "¿Ya tienes cuenta?"}</Muted>
            <Text
              accessibilityRole="button"
              onPress={() => {
                setError(null);
                setMode(mode === "login" ? "register" : "login");
              }}
              style={{ color: colors.brandDark, fontWeight: "600", marginTop: 4 }}
            >
              {mode === "login" ? "Crear cuenta con mi código" : "Entrar con mi cuenta"}
            </Text>
          </View>
          {!DEMO && <InstallHint />}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
