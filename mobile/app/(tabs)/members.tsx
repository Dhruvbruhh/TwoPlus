import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../src/lib/auth";
import { useAsync } from "../../src/lib/useAsync";
import { canSee, useStaffAccess } from "../../src/lib/staff";
import { listDeskMembers, standing, type DeskMember, type DeskStanding } from "../../src/lib/desk";
import { formatMoney, shortDate } from "../../src/lib/format";
import { Button, Card, Chip, EmptyState, Field, Row, Screen, Skeleton, T } from "../../src/components/ui";
import { color, space, themed } from "../../src/lib/theme";
import { tabBarSpace } from "./_layout";

type Filter = "all" | "expired" | "dues" | "ending";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "expired", label: "Expired" },
  { key: "dues", label: "Dues" },
  { key: "ending", label: "Ending" },
];

const RANK: Record<DeskStanding, number> = { expired: 0, dues: 1, ending: 2, active: 3, none: 3 };

const EMPTY: DeskMember[] = [];

export default function MembersScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useAuth();
  const access = useStaffAccess(session?.user.id);
  const see = access ? canSee(access.role) : null;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const state = useAsync(async () => (access ? listDeskMembers(access.orgId) : []), [access?.orgId], undefined, {
    refetchOnFocus: true,
  });

  const all = state.data ?? EMPTY;

  const counts = useMemo(() => {
    const c = { all: all.length, expired: 0, dues: 0, ending: 0 };
    for (const m of all) {
      const st = standing(m);
      if (st === "expired") c.expired++;
      else if (st === "dues") c.dues++;
      else if (st === "ending") c.ending++;
    }
    return c;
  }, [all]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all
      .filter((m) => {
        if (filter !== "all" && standing(m) !== filter) return false;
        if (!q) return true;
        return (
          m.name.toLowerCase().includes(q) ||
          (m.phone ?? "").toLowerCase().includes(q) ||
          m.code.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => RANK[standing(a)] - RANK[standing(b)] || a.name.localeCompare(b.name));
  }, [all, query, filter]);

  if (!access || !see) {
    return (
      <Screen>
        <EmptyState
          icon="business-outline"
          title="Staff only"
          body="This tab is for the gym's staff. Ask the owner to add your account on the web desk."
        />
      </Screen>
    );
  }

  return (
    <Screen
      refreshing={state.refreshing}
      onRefresh={() => void state.refresh()}
      contentStyle={{ paddingBottom: tabBarSpace(insets.bottom) }}
    >
      <Row style={{ paddingTop: space.md, justifyContent: "space-between", alignItems: "flex-start" }} gap={space.md}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T variant="caption" tone="faint" numberOfLines={1}>
            {access.orgName}
          </T>
          <T variant="h1">Members</T>
        </View>
        {see.desk ? (
          <Button
            label="Add member"
            icon="person-add-outline"
            compact
            onPress={() => router.push("/add-member")}
          />
        ) : null}
      </Row>

      <View style={{ gap: space.md }}>
        <Field
          label="Search"
          placeholder="Name, phone or code"
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        <Row gap={space.sm} style={{ flexWrap: "wrap" }}>
          {FILTERS.map((f) => (
            <ChoiceChip
              key={f.key}
              label={`${f.label} ${counts[f.key]}`}
              on={filter === f.key}
              onPress={() => setFilter(f.key)}
            />
          ))}
        </Row>
      </View>

      {state.loading && !state.data ? (
        <Skeleton height={220} />
      ) : state.error && !state.data ? (
        <EmptyState
          compact
          icon="cloud-offline-outline"
          title="Could not load members"
          body={state.error}
          action="Try again"
          onAction={() => void state.refresh()}
        />
      ) : shown.length ? (
        <Card style={{ padding: 0, gap: 0 }}>
          {shown.map((m, i) => (
            <MemberRow key={m.id} m={m} first={i === 0} onPress={() => router.push(`/member/${m.id}`)} />
          ))}
        </Card>
      ) : (
        <T variant="small" tone="muted">
          No member matches.
        </T>
      )}
    </Screen>
  );
}

function ChoiceChip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      hitSlop={6}
      style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}
    >
      <Chip label={label} tone={on ? "accent" : "surface"} />
    </Pressable>
  );
}

function MemberRow({ m, first, onPress }: { m: DeskMember; first: boolean; onPress: () => void }) {
  const st = standing(m);
  const status =
    st === "expired"
      ? { text: `Expired ${shortDate(m.endDate)}`, tone: "warning" as const }
      : st === "dues"
        ? { text: `${formatMoney(m.dueMinor)} due`, tone: "warning" as const }
        : st === "ending"
          ? { text: `Ends ${shortDate(m.endDate)}`, tone: "text" as const }
          : st === "active"
            ? { text: `Till ${shortDate(m.endDate)}`, tone: "muted" as const }
            : { text: "No plan", tone: "muted" as const };

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open ${m.name}`}
      style={({ pressed }) => [s.row, first ? null : s.rowLine, pressed ? { opacity: 0.65 } : null]}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <T variant="bodyStrong" numberOfLines={1}>
          {m.name}
        </T>
        <T variant="small" tone="muted" numberOfLines={1}>
          {m.code} · {m.planName ?? "No plan"}
        </T>
      </View>
      <T variant="small" tone={status.tone} numberOfLines={1}>
        {status.text}
      </T>
    </Pressable>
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
