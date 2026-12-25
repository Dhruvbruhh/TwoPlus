import React, { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "../../src/lib/supabase";
import { color, space, theme } from "../../src/lib/theme";
import { TabBar, type TabIcon } from "../../src/components/TabBar";
import { useAuth } from "../../src/lib/auth";
import { canSee, useStaffAccess } from "../../src/lib/staff";
import { dayKey, isMinor } from "../../src/lib/format";
import { usePrefs } from "../../src/lib/prefs";
import { Button, Card, EmptyState, Screen, T } from "../../src/components/ui";
import { Onboarding } from "../../src/components/Onboarding";

/**
 * Five labelled destinations (the HIG/Material 3 ceiling): Today, Train,
 * Classes, Food, You. Coach and Tools are hidden routes reached from Train,
 * Today and You. The bar is src/components/TabBar.
 *
 * Two gates run before the tabs render. Members under 18 stay on a consent
 * screen until the gym records a parent or guardian's consent (DPDP Act s.9).
 * Everyone on a database with migration 0021 sees the privacy notice once and
 * records acceptance with accept_privacy_notice(). On a database without 0019
 * or 0021 the columns are unknown (undefined) and the gates stay open.
 */
export default function TabsLayout() {
  const { member, session, signOut, refreshMember } = useAuth();
  const staff = useStaffAccess(session?.user.id);
  const staffOnly = !!staff && !member;
  const { prefs, ready } = usePrefs(member?.id);
  const [onboardedNow, setOnboardedNow] = useState(false);
  if (member && member.guardian_consent_at === null && isMinor(member.date_of_birth, dayKey())) {
    return (
      <Screen>
        <T variant="h1" style={{ paddingTop: space.xxl }}>
          One more step
        </T>
        <EmptyState
          icon="people-outline"
          title="A parent or guardian needs to agree first"
          body="You're under 18, so the law needs a parent or guardian to agree before this app shows your gym records. Ask them to come to the front desk with you. Once the gym has recorded it, tap Check again."
          action="Check again"
          onAction={() => void refreshMember()}
        />
        <Button label="Sign out" variant="secondary" onPress={() => void signOut()} />
      </Screen>
    );
  }
  if (member && member.privacy_notice_accepted_at === null) {
    return <PrivacyNotice onAgreed={() => void refreshMember()} />;
  }
  // Onboarding runs once, after the legal gates (consent then notice), so a
  // member is never asked to answer a survey before they are allowed in. It is
  // skipped on later launches because `prefs` is stored per member.
  if (member && ready && !prefs && !onboardedNow) {
    return <Onboarding onDone={() => setOnboardedNow(true)} />;
  }
  return (
    <Tabs
      backBehavior="history"
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: color.canvas },
      }}
    >
      {/* Staff without a member record (most owners) get the gym tabs only:
          member tabs would open on "your gym has not linked this email". */}
      <Tabs.Screen name="index" options={{ title: "Today", tabBarIcon: staffOnly ? undefined : tabIcon("today", "today-outline") }} />
      <Tabs.Screen name="train" options={{ title: "Train", tabBarIcon: staffOnly ? undefined : tabIcon("barbell", "barbell-outline") }} />
      <Tabs.Screen name="classes" options={{ title: "Classes", tabBarIcon: staffOnly ? undefined : tabIcon("calendar", "calendar-outline") }} />
      <Tabs.Screen name="nutrition" options={{ title: "Food", tabBarIcon: staffOnly ? undefined : tabIcon("restaurant", "restaurant-outline") }} />
      <Tabs.Screen name="profile" options={{ title: "You", tabBarIcon: staffOnly ? undefined : tabIcon("person-circle", "person-circle-outline") }} />
      {/* Staff only: a tab without an icon is not drawn, so members never see it.
          Members and Money are tabs only for staff with no member record; staff
          who also train here reach them from the Gym tab, so nobody gets 8 tabs. */}
      <Tabs.Screen name="gym" options={{ title: "Gym", tabBarIcon: staff ? tabIcon("business", "business-outline") : undefined }} />
      <Tabs.Screen name="members" options={{ title: "Members", tabBarIcon: staffOnly ? tabIcon("people", "people-outline") : undefined }} />
      <Tabs.Screen name="money" options={{ title: "Money", tabBarIcon: staff && staffOnly && canSee(staff.role).money ? tabIcon("wallet", "wallet-outline") : undefined }} />
      <Tabs.Screen name="chat" options={{ title: "Chat", tabBarIcon: staffOnly ? tabIcon("chatbubbles", "chatbubbles-outline") : undefined }} />
      <Tabs.Screen name="more" options={{ title: "More", tabBarIcon: staffOnly ? tabIcon("grid", "grid-outline") : undefined }} />
      {/* Pushed screens, not tabs: no icon keeps them out of the bar. */}
      <Tabs.Screen name="coach" options={{ title: "Coach" }} />
      <Tabs.Screen name="tools" options={{ title: "Tools" }} />
      <Tabs.Screen name="me" options={{ title: "You" }} />
    </Tabs>
  );
}

/** Tab glyph: filled when selected. */
function tabIcon(on: TabIcon, off: TabIcon) {
  return ({ focused, color: tint }: { focused: boolean; color: unknown }) => (
    <Ionicons name={focused ? on : off} size={22} color={tint as string} />
  );
}

/**
 * Bottom padding for tab screens. Solid themes dock the bar in the layout
 * flow, so this is breathing room only; glass themes float it over content,
 * so the last card must clear the pill too.
 */
export function tabBarSpace(insetBottom: number) {
  // + ASK_PLUS_CLEAR: the Ask Plus button floats above the bar, so the last card must clear it too.
  return (theme.style === "glass" ? space.xxxl + 76 + Math.max(insetBottom, 10) : space.xxxl) + ASK_PLUS_CLEAR;
}

const ASK_PLUS_CLEAR = 64;

export function Spacer() {
  return <View style={{ height: 12 }} />;
}

/**
 * The privacy notice, shown once before the tabs render. Plain language: what
 * is stored, where, and the limits of the fitness numbers. Agreement is
 * recorded server-side with the accept_privacy_notice() RPC (migration 0021).
 */
function PrivacyNotice({ onAgreed }: { onAgreed: () => void }) {
  const { signOut } = useAuth();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function agree() {
    setBusy(true);
    setErr(null);
    const { error } = await supabase.rpc("accept_privacy_notice");
    if (error) {
      setErr(error.message);
      setBusy(false);
      return;
    }
    onAgreed();
  }

  return (
    <Screen>
      <T variant="h1" style={{ paddingTop: space.xxl }}>
        Before you start
      </T>
      <Card>
        <T variant="body">
          Your gym added you to TwoPlus. TwoPlus stores what the gym and you enter: your name, contact details, date
          of birth, memberships, payments, attendance, workouts, body measurements and any progress photos you add.
        </T>
      </Card>
      <Card>
        <T variant="body">
          It is used only to run your membership and show you your training. No ads, no tracking, not sold.
        </T>
        <T variant="body" style={{ marginTop: space.md }}>
          It is stored with Supabase in the EU (Ireland).
        </T>
        <T variant="body" style={{ marginTop: space.md }}>
          Workouts, calorie targets and BMI are general fitness information, not medical advice. Check with a doctor
          before starting a new programme.
        </T>
        <T variant="body" style={{ marginTop: space.md }}>
          You can export or delete everything from Profile at any time.
        </T>
      </Card>
      {err ? (
        <T variant="small" tone="danger">
          {err}
        </T>
      ) : null}
      <Button label="I agree" loading={busy} onPress={() => void agree()} />
      <Pressable
        onPress={() => void Linking.openURL("https://twoplus.fit/privacy")}
        accessibilityRole="link"
        hitSlop={8}
        style={{ alignSelf: "center", minHeight: 44, justifyContent: "center" }}
      >
        <T variant="smallStrong" tone="accent">Read the full privacy policy</T>
      </Pressable>
      <Button label="Sign out" variant="secondary" onPress={() => void signOut()} />
    </Screen>
  );
}
