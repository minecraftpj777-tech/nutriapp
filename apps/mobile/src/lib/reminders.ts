import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { AndroidImportance, IosAuthorizationStatus } from "expo-notifications";
import { mealLabel } from "@nutriapp/core";
import { getItem, setItem } from "./storage";

const KEY = "nutriapp_reminders";

export interface ReminderSettings {
  enabled: boolean;
  times: Record<string, string>; // mealType -> "HH:MM"
}

export const DEFAULT_TIMES: Record<string, string> = {
  desayuno: "08:30",
  media_manana: "11:30",
  comida: "14:30",
  merienda: "18:00",
  cena: "21:00",
};

export const remindersSupported = Platform.OS === "ios" || Platform.OS === "android";

if (remindersSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export function parseTime(t: string): { hour: number; minute: number } | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

export async function loadReminders(): Promise<ReminderSettings> {
  const raw = await getItem(KEY);
  if (!raw) return { enabled: false, times: { ...DEFAULT_TIMES } };
  try {
    const v = JSON.parse(raw) as ReminderSettings;
    return { enabled: Boolean(v.enabled), times: { ...DEFAULT_TIMES, ...v.times } };
  } catch {
    return { enabled: false, times: { ...DEFAULT_TIMES } };
  }
}

/**
 * Guarda la configuración y reprograma los avisos diarios para las comidas indicadas.
 * Devuelve un mensaje de error si falta permiso o alguna hora no es válida.
 */
export async function applyReminders(settings: ReminderSettings, meals: string[]): Promise<string | null> {
  for (const meal of meals) {
    if (!parseTime(settings.times[meal] ?? "")) return `Hora no válida para ${mealLabel(meal)} (usa HH:MM)`;
  }
  if (!remindersSupported) return "Los recordatorios solo funcionan en la app de iOS o Android";
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (settings.enabled) {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("comidas", {
        name: "Recordatorios de comidas",
        importance: AndroidImportance.HIGH,
      });
    }
    const perm = await Notifications.requestPermissionsAsync();
    const granted = perm.granted || perm.ios?.status === IosAuthorizationStatus.PROVISIONAL;
    if (!granted) {
      await setItem(KEY, JSON.stringify({ ...settings, enabled: false }));
      return "Activa las notificaciones de NutriApp en los ajustes del móvil";
    }
    for (const meal of meals) {
      const { hour, minute } = parseTime(settings.times[meal])!;
      await Notifications.scheduleNotificationAsync({
        content: { title: `Hora de: ${mealLabel(meal).toLowerCase()}`, body: "Abre NutriApp para ver qué te toca." },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
          ...(Platform.OS === "android" ? { channelId: "comidas" } : {}),
        },
      });
    }
  }
  await setItem(KEY, JSON.stringify(settings));
  return null;
}
