import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../../src/lib/auth";
import { canSee, useStaffAccess } from "../../src/lib/staff";
import { Button, Card, EmptyState, Screen, T } from "../../src/components/ui";
import { color, space, themed } from "../../src/lib/theme";
import { tabBarSpace } from "./_layout";

/** Staff menu: the desk back office, filtered by what this role may see. */
export default function MoreScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session, member } = useAuth();
  const access = useStaffAccess(session?.user.id);
  const see = access ? canSee(access.role) : null;

  if (!access || !see) {
    return (
      <Screen>
        <EmptyState icon="business-outline" title="Staff only" body="This screen is for the gym's staff." />
      </Screen>
    );
  }

  const entries = [
    {
      show: see.coaching,
      icon: "calendar-outline" as const,
      title: "Classes",
      body: "Today's and upcoming classes, mark who came",
      href: "/desk-classes",
    },
    {
      show: access.role === "owner" || access.role === "manager",
      icon: "pricetag-outline" as const,
      title: "Plans",
      body: "Prices and durations members can buy",
      href: "/plans",
    },
    {
      show: see.money,
      icon: "receipt-outline" as const,
      title: "Expenses",
      body: "Rent, salaries and other spend this month",
      href: "/expenses",
    },
    {
      show: see.money,
      icon: "lock-closed-outline" as const,
      title: "Close the day",
      body: "Count the cash and lock today's totals",
      href: "/close-day",
    },
    {
      show: see.money,
      icon: "stats-chart-outline" as const,
      title: "This month",
      body: "Collected, spent and new members",
      href: "/month",
    },
  ].filter((e) => e.show);

  return (
    <Screen contentStyle={{ paddingBottom: tabBarSpace(insets.bottom) }}>
      {member ? (
        <Button
          label="Back"
          icon="chevron-back"
          variant="ghost"
          compact
          onPress={() => router.back()}
          style={{ alignSelf: "flex-start" }}
        />
      ) : null}

      <View style={{ gap: 2 }}>
        <T variant="caption" tone="faint" numberOfLines={1}>
          {access.orgName}
        </T>
        <T variant="h1">More</T>
      </View>

      <Card style={{ padding: 0, gap: 0 }}>
        {entries.map((l, i) => (
          <Pressable
            key={l.href}
            onPress={() => router.push(l.href as never)}
            accessibilityRole="button"
            accessibilityLabel={`${l.title}. ${l.body}`}
            style={[s.deskRow, i > 0 ? s.rowLine : null]}
          >
            <View style={s.iconTile}>
              <Ionicons name={l.icon} size={18} color={color.text} />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">{l.title}</T>
              <T variant="small" tone="muted">
                {l.body}
              </T>
            </View>
            <Ionicons name="chevron-forward" size={18} color={color.textFaint} />
          </Pressable>
        ))}
      </Card>
    </Screen>
  );
}

const s = themed(() =>
  StyleSheet.create({
    deskRow: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg },
    rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
    iconTile: {
      width: 40,
      height: 40,
      borderRadius: 12,
      borderCurve: "continuous",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: color.sunken,
    },
  }),
);
