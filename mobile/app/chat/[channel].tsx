import React, { useEffect, useRef, useState } from "react";
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../src/lib/auth";
import { useAsync } from "../../src/lib/useAsync";
import { useStaffAccess } from "../../src/lib/staff";
import { listMessages, onNewMessage, removeMessage, sendMessage, type ChatMessage } from "../../src/lib/chat";
import { dayKey, shortDate } from "../../src/lib/format";
import { haptic } from "../../src/lib/feedback";
import { toast } from "../../src/components/effects";
import { BackButton, Backdrop, Button, Chip, EmptyState, Row, T, ui } from "../../src/components/ui";
import { color, space } from "../../src/lib/theme";

/** One channel: the latest messages, a composer, and removal for the author or the desk. */
export default function ChannelScreen() {
  const { channel, name, posting } = useLocalSearchParams<{ channel: string; name?: string; posting?: string }>();
  const { member, session } = useAuth();
  const staff = useStaffAccess(session?.user.id);
  const orgId = staff?.orgId ?? member?.organization_id;
  const isStaff = !!staff;
  const title = name ?? "Channel";

  const me = {
    id: session?.user.id ?? "",
    name: staff ? "Staff" : [member?.first_name, member?.last_name].filter(Boolean).join(" "),
    isStaff,
  };

  const state = useAsync(() => listMessages(channel), [channel]);
  const list = useRef<FlatList<ChatMessage>>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  // Live updates and the poll both call the latest refresh, not the one from
  // the render that set them up.
  const refresh = useRef(state.refresh);
  refresh.current = state.refresh;

  useEffect(() => onNewMessage(channel, () => void refresh.current()), [channel]);

  useEffect(() => {
    // shortcut: 15 s polling backs up live updates; drop it once Realtime is confirmed on the live project.
    const id = setInterval(() => void refresh.current(), 15_000);
    return () => clearInterval(id);
  }, [channel]);

  useEffect(() => {
    if (state.data?.length) list.current?.scrollToEnd({ animated: false });
  }, [state.data?.length]);

  async function send() {
    const body = text.trim();
    if (!body || sending || !orgId) return;
    setSending(true);
    try {
      await sendMessage(orgId, channel, body, me);
      setText("");
      haptic.tap();
      await state.refresh();
      list.current?.scrollToEnd({ animated: true });
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not send the message", "warning");
    } finally {
      setSending(false);
    }
  }

  async function remove(id: string) {
    try {
      await removeMessage(id);
      toast("Message removed");
      await state.refresh();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not remove the message", "warning");
    }
  }

  function askRemove(m: ChatMessage) {
    Alert.alert("Remove this message?", undefined, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => void remove(m.id) },
    ]);
  }

  const canModerate = staff?.role === "owner" || staff?.role === "manager";
  const canPost = posting !== "staff" || isStaff;
  const messages = state.data ?? [];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.canvas }} edges={["top", "bottom"]}>
      <Backdrop />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Row gap={space.sm} style={{ paddingHorizontal: space.xl, paddingTop: space.lg, paddingBottom: space.md }}>
          <BackButton />
          <T variant="h3" numberOfLines={1} style={{ flex: 1 }}>
            # {title}
          </T>
        </Row>

        {!orgId ? (
          <View style={{ paddingHorizontal: space.xl }}>
            <EmptyState
              icon="chatbubbles-outline"
              title="No gym yet"
              body="Chat opens once your gym links this account."
            />
          </View>
        ) : (
          <FlatList
            ref={list}
            data={messages}
            keyExtractor={(m) => m.id}
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: space.xl, paddingVertical: space.md, gap: space.lg, flexGrow: 1 }}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              state.error && !state.data ? (
                <EmptyState
                  compact
                  icon="cloud-offline-outline"
                  title="Could not load messages"
                  body={state.error}
                  action="Try again"
                  onAction={() => void state.refresh()}
                />
              ) : (
                <T variant="small" tone="muted" style={{ textAlign: "center", marginTop: space.xl }}>
                  No messages yet. Say hello.
                </T>
              )
            }
            renderItem={({ item }) => (
              <Message
                m={item}
                canRemove={!item.removed && (item.authorId === me.id || canModerate)}
                onRemove={askRemove}
              />
            )}
          />
        )}

        {!canPost ? (
          <T variant="small" tone="muted" style={{ paddingHorizontal: space.xl, paddingBottom: space.md }}>
            Only staff post here.
          </T>
        ) : orgId ? (
          <Row gap={space.sm} style={{ paddingHorizontal: space.xl, paddingBottom: space.md, alignItems: "flex-end" }}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={`Message #${title}`}
              placeholderTextColor={color.textFaint}
              selectionColor={color.accentBright}
              multiline
              maxLength={2000}
              accessibilityLabel={`Message #${title}`}
              style={[ui.styles.input, { flex: 1, maxHeight: 120, paddingVertical: 10, textAlignVertical: "top" }]}
            />
            <Button
              label="Send"
              icon="send"
              compact
              disabled={sending || !text.trim()}
              onPress={() => void send()}
            />
          </Row>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Message({ m, canRemove, onRemove }: { m: ChatMessage; canRemove: boolean; onRemove: (m: ChatMessage) => void }) {
  const body = (
    <View style={{ gap: 2 }}>
      <Row gap={space.sm}>
        <T variant="smallStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
          {m.authorName}
        </T>
        {m.authorIsStaff ? <Chip label="Staff" /> : null}
        <T variant="caption" tone="faint" numberOfLines={1} style={{ flex: 1 }}>
          {stamp(m.createdAt)}
        </T>
      </Row>
      {m.removed ? (
        <T variant="body" tone="faint" style={{ fontStyle: "italic" }}>
          Message removed
        </T>
      ) : (
        <T variant="body">{m.body}</T>
      )}
    </View>
  );

  if (!canRemove) return body;
  return (
    <Pressable
      onLongPress={() => onRemove(m)}
      delayLongPress={400}
      accessibilityRole="button"
      accessibilityLabel={`Message from ${m.authorName}. Long press to remove`}
    >
      {body}
    </Pressable>
  );
}

/** The clock time, with the short date in front when the message is from an earlier day. */
function stamp(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const time = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  return dayKey(d) === dayKey() ? time : `${shortDate(iso)} · ${time}`;
}
