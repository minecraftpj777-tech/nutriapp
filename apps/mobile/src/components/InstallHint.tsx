import { useEffect, useState } from "react";
import { Platform, Text, View } from "react-native";
import { Button, Muted } from "@/components/ui";
import { colors } from "@/lib/theme";

// Solo en la versión web: explica cómo instalar NutriApp en la pantalla de inicio
// del móvil, sin tienda de apps. En Android/Chrome muestra el botón "Instalar".

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
}

function isStandalone(): boolean {
  if (typeof window === "undefined") return true;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia?.("(display-mode: standalone)").matches || nav.standalone === true;
}

function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function InstallHint() {
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const [hidden, setHidden] = useState(() => Platform.OS !== "web" || isStandalone());

  useEffect(() => {
    if (Platform.OS !== "web" || isStandalone()) return;
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallEvent);
    };
    const onInstalled = () => setHidden(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (Platform.OS !== "web" || hidden) return null;

  return (
    <View
      style={{ marginTop: 16, padding: 14, borderRadius: 12, backgroundColor: colors.brandLight }}
      accessibilityLabel="Instalar NutriApp"
    >
      <Text style={{ fontWeight: "600", color: colors.brandDark, marginBottom: 4 }}>Tenla siempre a mano</Text>
      {installEvent ? (
        <>
          <Muted>Añade NutriApp a tu pantalla de inicio. No ocupa casi nada y se abre como una app.</Muted>
          <View style={{ marginTop: 10 }}>
            <Button
              title="Instalar NutriApp"
              onPress={async () => {
                await installEvent.prompt();
                setInstallEvent(null);
              }}
            />
          </View>
        </>
      ) : isIOS() ? (
        <Muted>En iPhone: abre esta página en Safari, toca el botón Compartir (el cuadrado con la flecha) y elige «Añadir a pantalla de inicio».</Muted>
      ) : (
        <Muted>En Android: abre el menú del navegador (⋮) y elige «Instalar aplicación» o «Añadir a pantalla de inicio».</Muted>
      )}
    </View>
  );
}
