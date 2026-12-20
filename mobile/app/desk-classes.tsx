import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../src/lib/auth";
import { useAsync } from "../src/lib/useAsync";
import { canSee, useStaffAccess } from "../src/lib/staff";
import { listRoster, listUpcomingClasses, setAttendance, type RosterRow } from "../src/lib/coach-desk";
import { haptic } from "../src/lib/feedback";
import { toast } from "../src/components/effects";
import { Button, Card, Chip, EmptyState, Row, Screen, Skeleton, T } from "../src/components/ui";
import { color, space, themed } from "../src/lib/theme";

/** Today's and upcoming classes, with the roster to mark who came. */
export default function DeskClassesScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const access = useStaffAccess(session?.user.id);
  const see = access ? canSee(access.role) : null;

  const [openId, setOpenId] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  const state = useAsync(
    async () => {
      if (!access || !canSee(access.role).coaching) return null;
      return listUpcomingClasses(access);
    },
    [access?.orgId, access?.role, access?.staffId],
    undefined,
    { refetchOnFocus: true },
  );

  const roster = useAsync(
    async () => {
      if (!access || !openId) return null;
      const rows = await listRoster(access.orgId, openId);
      return { classId: openId, rows };
    },
    [access?.orgId, openId],
  );

  async function mark(r: RosterRow) {
    if (saving) return;
    const on = r.status === "attended";
    setSaving(r.bookingId);
    try {
      await setAttendance(r.bookingId, !on);
      haptic.success();
      toast("Attendance updated");
      void roster.refresh();
    } catch (e) {
      haptic.warning();
      toast(e instanceof Error ? e.message : "Could not update attendance", "warning");
    } finally {
      setSaving(null);
    }
  }

  const back = (
    <Button
      label="Back"
      icon="chevron-back"
      variant="ghost"
      compact
      onPress={() => router.back()}
      style={{ alignSelf: "flex-start" }}
    />
  );

  if (!access || !see?.coaching) {
    return (
      <Screen edges={["top", "bottom"]}>
        {back}
        <EmptyState
          icon="calendar-outline"
          title="Classes are for trainers and the desk"
          body="Ask the owner to change your role if you need to mark attendance."
        />
      </Screen>
    );
  }

  const classes = state.data ?? [];
  const openRows = openId && roster.data?.classId === openId ? roster.data.rows : null;

  return (
    <Screen
      edges={["top", "bottom"]}
      refreshing={state.refreshing}
      onRefresh={() => {
        void state.refresh();
        if (openId) void roster.refresh();
      }}
    >
      {back}
      <T variant="h1">Classes</T>

      {state.loading && !state.data ? (
        <Skeleton height={140} />
      ) : state.error && !state.data ? (
        <EmptyState
          compact
          icon="cloud-offline-outline"
          title="Could not load classes"
          body={state.error}
          action="Try again"
          onAction={() => void state.refresh()}
        />
      ) : classes.length ? (
        classes.map((c) => {
          const open = openId === c.id;
          const attended = openRows ? openRows.filter((r) => r.status === "attended").length : 0;
          return (
            <Card key={c.id} style={{ padding: 0, gap: 0 }}>
              <Pressable
                onPress={() => setOpenId(open ? null : c.id)}
                accessibilityRole="button"
                accessibilityLabel={`${c.name}, ${classTime(c.startsAt)}${open ? ", hide roster" : ", show roster"}`}
                accessibilityState={{ expanded: open }}
                style={({ pressed }) => [s.head, pressed ? { opacity: 0.7 } : null]}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T variant="bodyStrong" numberOfLines={1}>
                    {c.name}
                  </T>
                  <T variant="small" tone="muted" numberOfLines={1}>
                    {classTime(c.startsAt)} · {c.minutes} min
                  </T>
                </View>
                <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={color.textFaint} />
              </Pressable>

              {open ? (
                <View style={s.roster}>
                  {openRows === null && !roster.error ? (
                    <Skeleton height={48} />
                  ) : openRows === null && roster.error ? (
                    <EmptyState
                      compact
                      icon="cloud-offline-outline"
                      title="Could not load the roster"
                      body={roster.error}
                      action="Try again"
                      onAction={() => void roster.refresh()}
                    />
                  ) : openRows && openRows.length ? (
                    <>
                      <T variant="small" tone="muted">
                        {attended} of {openRows.length} came
                      </T>
                      {openRows.map((r) => (
                        <Row key={r.bookingId} gap={space.md} style={s.memberRow}>
                          <T variant="body" numberOfLines={1} style={{ flex: 1 }}>
                            {r.name}
                          </T>
                          <ChoiceChip
                            label="Came"
                            a11yLabel={`${r.name} came`}
                            on={r.status === "attended"}
                            disabled={saving === r.bookingId}
                            onPress={() => void mark(r)}
                          />
                        </Row>
                      ))}
                    </>
                  ) : (
                    <T variant="small" tone="muted">
                      Nobody has booked this class yet.
                    </T>
                  )}
                </View>
              ) : null}
            </Card>
          );
        })
      ) : (
        <EmptyState
          icon="calendar-outline"
          title="No classes coming up"
          body={access.role === "trainer" ? "Classes you lead will show here." : "Classes the gym schedules will show here."}
        />
      )}
    </Screen>
  );
}

function classTime(startsAt: string) {
  return new Date(startsAt).toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function ChoiceChip({
  label,
  on,
  onPress,
  disabled,
  a11yLabel,
}: {
  label: string;
  a11yLabel?: string;
  on: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityLabel={a11yLabel ?? label}
      accessibilityState={{ checked: on, disabled: !!disabled }}
      hitSlop={6}
      style={({ pressed }) => (disabled ? { opacity: 0.5 } : pressed ? { opacity: 0.7 } : null)}
    >
      <Chip label={label} tone={on ? "accent" : "surface"} />
    </Pressable>
  );
}

const s = themed(() =>
  StyleSheet.create({
    head: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg },
    roster: {
      gap: space.sm,
      paddingHorizontal: space.lg,
      paddingTop: space.md,
      paddingBottom: space.lg,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: color.line,
    },
    memberRow: { minHeight: 44 },
  }),
);
