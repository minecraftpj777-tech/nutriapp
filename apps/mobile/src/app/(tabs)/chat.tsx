import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Text, TextInput, View, Pressable } from "react-native";
import { useFocusEffect } from "expo-router";
import { useAuth } from "@/lib/auth";
import type { Message } from "@/lib/api";
import { ErrorText, s } from "@/components/ui";
import { colors } from "@/lib/theme";

const POLL_MS = 15000;

export default function ChatScreen() {
  const { api, me } = useAuth();
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList<Message>>(null);

  const load = useCallback(async () => {
    try {
      const r = await api<{ messages: Message[] }>("/api/mobile/messages");
      setMessages(r.messages);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    }
  }, [api]);

  useFocusEffect(
    useCallback(() => {
      load();
      const id = setInterval(load, POLL_MS);
      return () => clearInterval(id);
    }, [load]),
  );

  useEffect(() => {
    if (messages?.length) setTimeout(() => listRef.current?.scrollToEnd({ animated: false }), 50);
  }, [messages?.length]);

  async function send() {
    const content = text.trim();
    if (!content) return;
    setSending(true);
    try {
      const r = await api<{ message: Message }>("/api/mobile/messages", { method: "POST", body: { content } });
      setMessages((m) => [...(m ?? []), r.message]);
      setText("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
    } finally {
      setSending(false);
    }
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <FlatList
        ref={listRef}
        data={messages ?? []}
        keyExtractor={(m) => String(m.id)}
        contentContainerStyle={{ padding: 16, gap: 8 }}
        ListEmptyComponent={
          <Text style={{ color: colors.muted, textAlign: "center", marginTop: 32 }}>
            {messages === null ? "Cargando…" : `Escribe a ${me?.nutritionist ?? "tu nutricionista"} cuando lo necesites.`}
          </Text>
        }
        renderItem={({ item }) => {
          const mine = item.sender === "client";
          return (
            <View style={{ alignItems: mine ? "flex-end" : "flex-start" }}>
              <View style={{ maxWidth: "80%", backgroundColor: mine ? colors.brand : colors.card, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8, borderWidth: mine ? 0 : 1, borderColor: colors.border }}>
                <Text style={{ color: mine ? "#fff" : colors.text }}>{item.content}</Text>
                <Text style={{ fontSize: 10, marginTop: 2, color: mine ? "#d1fae5" : colors.muted }}>
                  {new Date(item.createdAt).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                </Text>
              </View>
            </View>
          );
        }}
      />
      {error && (
        <View style={{ paddingHorizontal: 16 }}>
          <ErrorText>{error}</ErrorText>
        </View>
      )}
      <View style={{ flexDirection: "row", gap: 8, padding: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card }}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Escribe un mensaje…"
          placeholderTextColor={colors.muted}
          multiline
          style={[s.input, { flex: 1, maxHeight: 100 }]}
        />
        <Pressable
          accessibilityRole="button"
          onPress={send}
          disabled={sending || !text.trim()}
          style={{ backgroundColor: colors.brand, borderRadius: 10, paddingHorizontal: 16, justifyContent: "center", opacity: sending || !text.trim() ? 0.5 : 1 }}
        >
          <Text style={{ color: "#fff", fontWeight: "600" }}>Enviar</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
