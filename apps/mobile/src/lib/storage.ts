import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { DEMO } from "./demo";

// En iOS/Android el token va al llavero cifrado; en web a localStorage (si el navegador lo permite).
// En la demostración se guarda solo en memoria.
const memory = new Map<string, string>();
const memoryOnly = () => DEMO || !globalThis.localStorage;

export async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    if (memoryOnly()) return memory.get(key) ?? null;
    try {
      return globalThis.localStorage.getItem(key);
    } catch {
      return memory.get(key) ?? null;
    }
  }
  return SecureStore.getItemAsync(key);
}

export async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    memory.set(key, value);
    if (!memoryOnly()) {
      try {
        globalThis.localStorage.setItem(key, value);
      } catch {
        // Navegador sin almacenamiento: queda en memoria mientras la pestaña esté abierta.
      }
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

export async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === "web") {
    memory.delete(key);
    if (!memoryOnly()) {
      try {
        globalThis.localStorage.removeItem(key);
      } catch {
        // Sin almacenamiento: no hay nada más que borrar.
      }
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}
