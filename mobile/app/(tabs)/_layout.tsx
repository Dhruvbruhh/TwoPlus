import React, { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "../../src/lib/supabase";
import { color, space } from "../../src/lib/theme";
import { GlassDock, type DockIcon } from "../../src/components/GlassDock";
import { useAuth } from "../../src/lib/auth";
import { dayKey, isMinor } from "../../src/lib/format";
import { usePrefs } from "../../src/lib/prefs";
import { Button, Card, EmptyState, Screen, T } from "../../src/components/ui";
import { Onboarding } from "../../src/components/Onboarding";

/**
 * Five destinations (the HIG/Material 3 ceiling); Coach and Tools are
 * hidden routes reached from Train and Profile. The bar is the glass dock
 * (src/components/GlassDock): a floating icon dock, not an OS default strip.
 *
 * Two gates run before the tabs render. Members under 18 stay on a consent
 * screen until the gym records a parent or guardian's consent (DPDP Act s.9).
 * Everyone on a database with migration 0021 sees the privacy notice once and
 * records acceptance with accept_privacy_notice(). On a database without 0019
 * or 0021 the columns are unknown (undefined) and the gates stay open.
 */
export default function TabsLayout() {
  const { member, signOut, refreshMember } = useAuth();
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
      tabBar={(props) => <GlassDock {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: color.canvas },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: dockIcon("home", "home-outline") }} />
      <Tabs.Screen name="train" options={{ title: "Train", tabBarIcon: dockIcon("barbell", "barbell-outline") }} />
      <Tabs.Screen name="community" options={{ title: "Community", tabBarIcon: dockIcon("people", "people-outline") }} />
      <Tabs.Screen name="nutrition" options={{ title: "Nutrition", tabBarIcon: dockIcon("nutrition", "nutrition-outline") }} />
      <Tabs.Screen
        name="coach"
        options={{
          title: "Coach",
          tabBarItemStyle: { display: "none" },
        }}
      />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: dockIcon("person", "person-outline") }} />
      <Tabs.Screen
        name="tools"
        options={{
          title: "Tools",
          // Sixth destination would break the 5-tab navigation ceiling
          // (HIG/Material 3); calculators live one tap away in Profile,
          // nutrition took the tab slot.
          tabBarItemStyle: { display: "none" },
        }}
      />
    </Tabs>
  );
}

/** Dock glyph: filled when selected. Screens without a tabBarIcon (Coach, Tools) stay out of the dock. */
function dockIcon(on: DockIcon, off: DockIcon) {
  return ({ focused, color: tint }: { focused: boolean; color: unknown }) => (
    <Ionicons name={focused ? on : off} size={23} color={tint as string} />
  );
}

/** Shared bottom padding so no screen hides content behind the floating dock. */
export function tabBarSpace(insetBottom: number) {
  return 104 + Math.max(insetBottom, 0);
}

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
