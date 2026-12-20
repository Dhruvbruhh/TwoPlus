import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../src/lib/auth";
import { useAsync } from "../../src/lib/useAsync";
import { canSee, useStaffAccess } from "../../src/lib/staff";
import { METHODS, listDeskMembers, moneyToday } from "../../src/lib/desk";
import { formatMoney, humanise } from "../../src/lib/format";
import { Card, EmptyState, Screen, SectionHeader, Skeleton, T } from "../../src/components/ui";
import { color, inkCard, radius, space, themed } from "../../src/lib/theme";
import { tabBarSpace } from "./_layout";

export default function MoneyScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useAuth();
  const access = useStaffAccess(session?.user.id);
  const see = access ? canSee(access.role) : null;

  const state = useAsync(
    async () => {
      if (!access || !canSee(access.role).money) return null;
      const [day, members] = await Promise.all([moneyToday(access.orgId), listDeskMembers(access.orgId)]);
      return { day, members };
    },
    [access?.orgId, access?.role],
    undefined,
    { refetchOnFocus: true },
  );

  const members = state.data?.members;
  const dues = useMemo(
    () => (members ?? []).filter((m) => m.dueMinor > 0).sort((a, b) => b.dueMinor - a.dueMinor),
    [members],
  );
  const names = useMemo(() => new Map((members ?? []).map((m) => [m.id, m.name])), [members]);

  if (!access || !see?.money) {
    return (
      <Screen>
        <EmptyState
          icon="wallet-outline"
          title="Money is for the owner, manager and finance"
          body="Ask the owner to change your role if you need to see payments."
        />
      </Screen>
    );
  }

  const paid = state.data?.day.paid ?? [];
  const totalMinor = state.data?.day.totalMinor ?? 0;

  return (
    <Screen
      refreshing={state.refreshing}
      onRefresh={() => void state.refresh()}
      contentStyle={{ paddingBottom: tabBarSpace(insets.bottom) }}
    >
      <View style={{ paddingTop: space.md, gap: 2 }}>
        <T variant="caption" tone="faint" numberOfLines={1}>
          {access.orgName}
        </T>
        <T variant="h1">Money</T>
      </View>

      <View style={[s.hero, inkCard]}>
        <T variant="caption" tone="onInkMuted">
          Collected today
        </T>
        {state.loading && !state.data ? (
          <Skeleton height={40} style={{ marginTop: space.sm, opacity: 0.4 }} />
        ) : state.error && !state.data ? (
          <T variant="small" tone="onInkMuted" style={{ marginTop: space.sm }}>
            {state.error}
          </T>
        ) : (
          <>
            <T variant="h1" tone="onInk" numberOfLines={1} style={{ marginTop: space.xs }}>
              {formatMoney(totalMinor)}
            </T>
            <T variant="caption" tone="onInkMuted">
              {paid.length} {paid.length === 1 ? "payment" : "payments"}
            </T>
          </>
        )}
      </View>

      <SectionHeader title="Dues to collect" />
      {state.loading && !state.data ? (
        <Skeleton height={64} />
      ) : dues.length ? (
        <Card style={{ padding: 0, gap: 0 }}>
          {dues.map((m, i) => (
            <Pressable
              key={m.id}
              onPress={() => router.push(`/member/${m.id}`)}
              accessibilityRole="button"
              accessibilityLabel={`Open ${m.name}`}
              style={({ pressed }) => [s.row, i > 0 ? s.rowLine : null, pressed ? { opacity: 0.65 } : null]}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <T variant="bodyStrong" numberOfLines={1}>
                  {m.name}
                </T>
              </View>
              <T variant="small" tone="warning" numberOfLines={1}>
                {formatMoney(m.dueMinor)} due
              </T>
            </Pressable>
          ))}
        </Card>
      ) : (
        <EmptyState
          compact
          icon="checkmark-circle-outline"
          title="No dues"
          body="No member has an unpaid balance right now."
        />
      )}

      <SectionHeader title="Today's payments" />
      {state.loading && !state.data ? (
        <Skeleton height={64} />
      ) : paid.length ? (
        <Card style={{ padding: 0, gap: 0 }}>
          {paid.map((p, i) => (
            <View key={p.id} style={[s.row, i > 0 ? s.rowLine : null]}>
              <T variant="small" numberOfLines={2} style={{ flex: 1 }}>
                {names.get(p.memberId) ?? "Member"} · {formatMoney(p.amountMinor)} · {METHODS.find((x) => x.id === p.method)?.label ?? humanise(p.method)}
              </T>
            </View>
          ))}
        </Card>
      ) : (
        <EmptyState
          compact
          icon="receipt-outline"
          title="No payments yet today"
          body="Payments recorded at the desk today show here."
        />
      )}
    </Screen>
  );
}

const s = themed(() =>
  StyleSheet.create({
    hero: { borderRadius: radius.lg, borderCurve: "continuous", padding: space.lg },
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
