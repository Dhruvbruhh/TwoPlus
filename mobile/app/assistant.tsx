import React, { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { askAssistant, type ChatTurn } from "../src/lib/assistant";
import { Backdrop, Button, T } from "../src/components/ui";
import { color, font, HIT, radius, space } from "../src/lib/theme";

const STARTERS = [
  "How do I book a class?",
  "Make me a 3-day beginner plan",
  "High-protein veg breakfast ideas",
  "How do I log a meal?",
];

/** Chat with Plus: app help, exercise and diet tips. Not saved anywhere. */
export default function AssistantScreen() {
  const router = useRouter();
  const [chat, setChat] = useState<ChatTurn[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  // Opened with a question (e.g. from an exercise: "How do I do Pull-up?"): ask it straight away, once.
  const { q } = useLocalSearchParams<{ q?: string }>();
  const asked = useRef(false);

  async function send(raw: string) {
    const content = raw.trim();
    if (!content || busy) return;
    setText("");
    await ask([...chat, { role: "user", content }]);
  }

  async function ask(next: ChatTurn[]) {
    setChat(next);
    setError(null);
    setBusy(true);
    try {
      const reply = await askAssistant(next);
      setChat([...next, { role: "assistant", content: reply }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Plus couldn't answer right now. Try again.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (q && !asked.current) {
      asked.current = true;
      void send(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once for the opening question
  }, [q]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.canvas }} edges={["top", "bottom"]}>
      <Backdrop />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: space.xl, paddingTop: space.lg, paddingBottom: space.md }}>
          <View style={{ flex: 1 }}>
            <T variant="h2">Ask Plus</T>
            <T variant="small" tone="muted">
              App help, exercise and diet tips
            </T>
          </View>
          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close Plus"
            style={{ width: HIT, height: HIT, alignItems: "flex-end", justifyContent: "center" }}
          >
            <Ionicons name="close" size={24} color={color.textMuted} />
          </Pressable>
        </View>

        <ScrollView
          ref={scroll}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.lg, gap: space.md }}
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
          keyboardShouldPersistTaps="handled"
        >
          {chat.length === 0 ? (
            <View style={{ gap: space.sm, paddingTop: space.md }}>
              <T variant="body" tone="muted">
                Hi, I'm Plus. Ask me how to use the app, or for workout and food ideas. Try one of these:
              </T>
              {STARTERS.map((s) => (
                <Pressable
                  key={s}
                  onPress={() => void send(s)}
                  accessibilityRole="button"
                  style={{
                    minHeight: HIT,
                    justifyContent: "center",
                    paddingHorizontal: space.lg,
                    borderRadius: radius.lg,
                    backgroundColor: color.paneFill,
                    borderWidth: 1,
                    borderColor: color.paneEdge,
                  }}
                >
                  <T variant="body">{s}</T>
                </Pressable>
              ))}
            </View>
          ) : null}

          {chat.map((m, i) => (
            <View
              key={i}
              accessibilityLabel={`${m.role === "user" ? "You" : "Plus"}: ${m.content}`}
              style={{
                alignSelf: m.role === "user" ? "flex-end" : "flex-start",
                maxWidth: "86%",
                paddingHorizontal: space.lg,
                paddingVertical: space.md,
                borderRadius: radius.lg,
                backgroundColor: m.role === "user" ? color.accent : color.paneFill,
                borderWidth: m.role === "user" ? 0 : 1,
                borderColor: color.paneEdge,
              }}
            >
              <T variant="body" style={{ color: m.role === "user" ? color.onAccent : color.text }}>
                {m.content}
              </T>
            </View>
          ))}

          {busy ? (
            <T variant="small" tone="faint" accessibilityLiveRegion="polite">
              Plus is typing...
            </T>
          ) : null}
          {error ? (
            <View style={{ gap: space.sm, alignItems: "flex-start" }}>
              <T variant="small" tone="danger" accessibilityLiveRegion="polite">
                {error}
              </T>
              <Button label="Try again" variant="secondary" compact onPress={() => void ask(chat)} />
            </View>
          ) : null}
        </ScrollView>

        <View style={{ paddingHorizontal: space.xl, paddingBottom: space.md, gap: space.xs }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-end",
              gap: space.sm,
              padding: 6,
              borderRadius: radius.lg,
              backgroundColor: color.controlFill,
              borderWidth: 1,
              borderColor: color.controlEdge,
            }}
          >
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Ask about the app, training or food"
              placeholderTextColor={color.textFaint}
              selectionColor={color.accentBright}
              multiline
              maxLength={1000}
              accessibilityLabel="Message to Plus"
              style={{ flex: 1, minHeight: HIT - 4, maxHeight: 120, paddingHorizontal: space.md, paddingVertical: 10, color: color.text, fontFamily: font.regular, fontSize: 16 }}
            />
            <Pressable
              onPress={() => void send(text)}
              disabled={!text.trim() || busy}
              accessibilityRole="button"
              accessibilityLabel="Send"
              style={{
                width: HIT,
                height: HIT,
                borderRadius: HIT / 2,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: color.accent,
                opacity: !text.trim() || busy ? 0.4 : 1,
              }}
            >
              <Ionicons name="arrow-up" size={20} color={color.onAccent} />
            </Pressable>
          </View>
          <T variant="caption" tone="faint" style={{ textAlign: "center" }}>
            General guidance, not medical advice. Chats are not saved.
          </T>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
