import React from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "../src/lib/auth";
import { useAsync } from "../src/lib/useAsync";
import { canSee, useStaffAccess } from "../src/lib/staff";
import { monthGlance } from "../src/lib/owner-desk";
import { formatMoney } from "../src/lib/format";
import { Button, Card, EmptyState, Row, Screen, Skeleton, T } from "../src/components/ui";
import { color, inkCard, radius, space, themed } from "../src/lib/theme";

/** This month at a glance: collected, spent and new members. */
export default function MonthScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const access = useStaffAccess(session?.user.id);
  const see = access ? canSee(access.role) : null;

  const state = useAsync(
    async () => {
      if (!access || !canSee(access.role).money) return null;
      return monthGlance(access.orgId);
    },
    [access?.orgId, access?.role],
    undefined,
    { refetchOnFocus: true },
  );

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

  if (!access || !see?.money) {
    return (
      <Screen edges={["top", "bottom"]}>
        {back}
        <EmptyState
          icon="stats-chart-outline"
          title="This month is for the owner, manager and finance"
          body="Ask the owner to change your role if you need to see the month's totals."
        />
      </Screen>
    );
  }

  const data = state.data;
  const left = data ? data.collectedMinor - data.expensesMinor : 0;
  const rows = data
    ? [
        { label: "Spent", value: formatMoney(data.expensesMinor), tone: "text" as const },
        {
          label: "Left after spending",
          value: formatMoney(left),
          tone: left < 0 ? ("warning" as const) : ("text" as const),
        },
        { label: "New members", value: String(data.newMembers), tone: "text" as const },
      ]
    : [];

  return (
    <Screen edges={["top", "bottom"]} refreshing={state.refreshing} onRefresh={() => void state.refresh()}>
      {back}
      <T variant="h1">This month</T>

      {state.loading && !data ? (
        <Skeleton height={180} />
      ) : state.error && !data ? (
        <EmptyState
          compact
          icon="cloud-offline-outline"
          title="Could not load the month"
          body={state.error}
          action="Try again"
          onAction={() => void state.refresh()}
        />
      ) : data ? (
        <>
          <View style={[s.hero, inkCard]}>
            <T variant="caption" tone="onInkMuted">
              Collected
            </T>
            <T variant="h1" tone="onInk" numberOfLines={1} style={{ marginTop: space.xs }}>
              {formatMoney(data.collectedMinor)}
            </T>
            <T variant="caption" tone="onInkMuted">
              {compareText(data.collectedMinor, data.lastMonthMinor)}
            </T>
          </View>

          <Card style={{ padding: 0, gap: 0 }}>
            {rows.map((r, i) => (
              <Row key={r.label} gap={space.md} style={[s.row, i > 0 ? s.rowLine : null]}>
                <T variant="small" tone="muted" style={{ flex: 1 }}>
                  {r.label}
                </T>
                <T variant="bodyStrong" tone={r.tone}>
                  {r.value}
                </T>
              </Row>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

function compareText(collectedMinor: number, lastMonthMinor: number) {
  if (collectedMinor === lastMonthMinor) return "Same as last month";
  return `${formatMoney(Math.abs(collectedMinor - lastMonthMinor))} ${
    collectedMinor > lastMonthMinor ? "more" : "less"
  } than last month`;
}

const s = themed(() =>
  StyleSheet.create({
    hero: { borderRadius: radius.lg, borderCurve: "continuous", padding: space.lg },
    row: {
      paddingHorizontal: space.lg,
      paddingVertical: space.md,
    },
    rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
  }),
);
