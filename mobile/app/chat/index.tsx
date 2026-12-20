import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../src/lib/auth";
import { useAsync } from "../../src/lib/useAsync";
import { useStaffAccess } from "../../src/lib/staff";
import { listChannels } from "../../src/lib/chat";
import { BackButton, Card, Chip, EmptyState, Screen, Skeleton, T } from "../../src/components/ui";
import { color, space, themed } from "../../src/lib/theme";
import { tabBarSpace } from "../(tabs)/_layout";

/** The gym's channels: announcements, general, and staff only where the server allows it. */
export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { member, session } = useAuth();
  const staff = useStaffAccess(session?.user.id);
  const orgId = staff?.orgId ?? member?.organization_id;
  const isStaff = !!staff;

  const state = useAsync(
    async () => (orgId ? listChannels(orgId, isStaff) : []),
    [orgId, isStaff],
    undefined,
    { refetchOnFocus: true },
  );

  const back = router.canGoBack() ? <BackButton /> : null;

  if (!orgId) {
    return (
      <Screen contentStyle={{ paddingBottom: tabBarSpace(insets.bottom) }}>
        {back}
        <EmptyState
          icon="chatbubbles-outline"
          title="No gym yet"
          body="Chat opens once your gym links this account."
        />
      </Screen>
    );
  }

  const channels = state.data ?? [];

  return (
    <Screen contentStyle={{ paddingBottom: tabBarSpace(insets.bottom) }}>
      {back}

      <View style={{ gap: 2 }}>
        <T variant="caption" tone="faint" numberOfLines={1}>
          {staff?.orgName ?? "Your gym"}
        </T>
        <T variant="h1">Chat</T>
      </View>

      {state.loading && !state.data ? (
        <Skeleton height={160} />
      ) : state.error && !state.data ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="Could not load the channels"
          body={state.error}
          action="Try again"
          onAction={() => void state.refresh()}
        />
      ) : channels.length ? (
        <Card style={{ padding: 0, gap: 0 }}>
          {channels.map((c, i) => {
            const tag = c.audience === "staff" ? "Staff only" : c.posting === "staff" ? "Staff post" : null;
            return (
              <Pressable
                key={c.id}
                onPress={() => router.push({ pathname: "/chat/[channel]", params: { channel: c.id, name: c.name, posting: c.posting } })}
                accessibilityRole="button"
                accessibilityLabel={`Open # ${c.name}${c.topic ? `. ${c.topic}` : ""}${tag ? `. ${tag}` : ""}`}
                style={({ pressed }) => [s.row, i > 0 ? s.rowLine : null, pressed ? { opacity: 0.65 } : null]}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T variant="bodyStrong" numberOfLines={1}>
                    # {c.name}
                  </T>
                  {c.topic ? (
                    <T variant="small" tone="muted" numberOfLines={2}>
                      {c.topic}
                    </T>
                  ) : null}
                </View>
                {tag ? <Chip label={tag} /> : null}
              </Pressable>
            );
          })}
        </Card>
      ) : (
        <EmptyState
          icon="chatbubbles-outline"
          title="No channels yet"
          body="Your gym has not opened any channels."
          action="Try again"
          onAction={() => void state.refresh()}
        />
      )}
    </Screen>
  );
}

const s = themed(() =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
      paddingHorizontal: space.lg,
      paddingVertical: space.md,
    },
    rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
  }),
);
