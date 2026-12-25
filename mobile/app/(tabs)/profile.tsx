import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Linking, Modal, Pressable, StyleSheet, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../src/lib/auth";
import { useAsync } from "../../src/lib/useAsync";
import {
  deleteMyAccount,
  deleteProgressPhoto,
  exportMyData,
  getInvoices,
  getProgressPhotos,
  replayPending,
  uploadProgressPhoto,
  wipeLocalMemberData,
} from "../../src/lib/data";
import {
  isNetworkError,
  readOutbox,
  withPendingMeasurement,
  writeOutbox,
  type OutboxItem,
} from "../../src/lib/outbox";
import { haptic } from "../../src/lib/feedback";
import {
  DAY_CHOICES,
  EXPERIENCES,
  GOALS,
  UNITS,
  clampDays,
  goalLabel,
  usePrefs,
} from "../../src/lib/prefs";
import {
  addMeasurement,
  getAttendance,
  getMeasurements,
  getMemberships,
  getPayments,
  getOrg,
  formatMoney,
  type Measurement,
} from "../../src/lib/data";
import { dayKey, daysLeft, humanise, initials, invoiceBalance, isMinor, shortDate, streakFrom } from "../../src/lib/format";
import Constants from "expo-constants";
import {
  BackButton,
  Button,
  Card,
  Chip,
  Divider,
  EmptyState,
  Row,
  Screen,
  SectionHeader,
  Skeleton,
  Stat,
  T,
} from "../../src/components/ui";
import { VolumeBars } from "../../src/components/charts";
import { BorderBeam } from "../../src/components/effects";
import { applyTheme, color, glass, HIT, inkCard, PALETTE_NAMES, PALETTE_ORDER, PALETTES, radius, space, theme, themed, type ThemeMode, type ThemeStyle } from "../../src/lib/theme";
import { tabBarSpace } from "./_layout";

export type Section = "membership" | "payments" | "visits" | "body" | "setup" | "account";

const TITLES: Record<Section, string> = {
  membership: "Membership",
  payments: "Payments and invoices",
  visits: "Visit history",
  body: "Body and progress",
  setup: "Training setup",
  account: "Account settings",
};

/** One read of the member's record, shared by the hub and every section page (same cache key). */
function useProfileData() {
  const { member } = useAuth();
  const state = useAsync(
    async () => {
      if (!member) return null;
      const [org, memberships, payments, attendance, measurements, invoices] = await Promise.all([
        getOrg(member.organization_id),
        getMemberships(member.id),
        getPayments(member.id),
        getAttendance(member.id, 120),
        getMeasurements(member.id),
        getInvoices(member.id),
      ]);
      return { org, memberships, payments, attendance, measurements, invoices };
    },
    [member?.id, member?.organization_id],
    member ? `profile:${member.id}` : undefined,
  );
  const currency = state.data?.org?.currency ?? "INR";
  const activePlan = state.data?.memberships.find((m) => m.status === "active") ?? state.data?.memberships[0] ?? null;
  const openInvoices = (state.data?.invoices ?? []).filter((i) => i.status !== "void");
  const outstanding = openInvoices.reduce((sum, i) => sum + invoiceBalance(i), 0);
  const spend = (state.data?.payments ?? []).filter((p) => p.status === "paid").reduce((sum, p) => sum + p.amount_minor, 0);
  const left = daysLeft(activePlan?.end_date ?? null);
  const streak = streakFrom((state.data?.attendance ?? []).map((a) => a.check_in));
  const latestWeight = state.data?.measurements.find((m) => m.weight_kg != null)?.weight_kg ?? null;
  return { state, currency, activePlan, openInvoices, outstanding, spend, left, streak, latestWeight };
}

const MODE_LABEL: Record<ThemeMode, string> = { light: "Light", dark: "Dark", system: "Match phone" };

/**
 * The You hub, laid out like District's profile: a hero with the member's name, three
 * numbers, the member pass, then grouped rows. Every row opens its own page (the "me"
 * route) or a sheet; nothing expands inline.
 *
 * Profile is the member's own record, read-only by design: the gym owns this
 * data, and letting a member edit their own membership status or attendance
 * would make the audit trail worthless. Contact changes go through the desk.
 */
export default function ProfileScreen() {
  const { member, session, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { prefs } = usePrefs(member?.id);
  const [sheet, setSheet] = useState(false);
  const d = useProfileData();
  const { state } = d;
  const open = (section: Section) => router.push({ pathname: "/me", params: { section } });

  async function confirmSignOut() {
    const queued = member ? (await readOutbox(member.id)).length : 0;
    Alert.alert(
      "Sign out?",
      queued
        ? `${queued} change(s) made offline have not reached your gym yet and will be discarded from this phone. Open the app while online first to sync them. Your meal and water log on this phone is removed too.`
        : "You will need your password to sign back in. Your meal and water log is kept only on this phone, so it is removed too. Workouts, visits and payments stay with your gym.",
      [
        { text: "Cancel", style: "cancel" },
        { text: queued ? "Discard and sign out" : "Sign out", style: "destructive", onPress: () => void signOut() },
      ],
    );
  }

  const fullName = member ? `${member.first_name} ${member.last_name ?? ""}`.trim() : "Member";
  const stats = [
    { label: "Visits", value: state.data ? String(state.data.attendance.length) : "–", section: "visits" as Section },
    { label: "Day streak", value: state.data ? String(d.streak) : "–", section: "visits" as Section },
    {
      label: "Days left",
      value: d.left == null ? "–" : String(Math.max(0, d.left)),
      section: "membership" as Section,
    },
  ];

  return (
    <Screen
      refreshing={state.refreshing}
      onRefresh={() => {
        void state.refresh();
      }}
      contentStyle={{ paddingBottom: tabBarSpace(insets.bottom) }}
    >
      {/* Hero: who you are, at the top, centred. A soft wash of the theme accent behind. */}
      <View style={s.hero}>
        <LinearGradient
          colors={[color.accentSoft, "transparent"]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View style={s.heroAvatar}>
          <T variant="display" style={{ color: color.onVolt, fontSize: 34, lineHeight: 40 }}>
            {initials(member?.first_name ?? null, member?.last_name ?? null)}
          </T>
        </View>
        <T variant="h1" align="center" numberOfLines={1} style={{ marginTop: space.md }}>
          {fullName}
        </T>
        <T variant="small" tone="muted" align="center" numberOfLines={1}>
          {state.data?.org?.name ?? "Your gym"}
          {d.activePlan?.plan_name ? ` · ${d.activePlan.plan_name}` : ""}
        </T>
        <Row style={{ marginTop: space.lg, justifyContent: "space-around", alignSelf: "stretch" }}>
          {stats.map((st) => (
            <Pressable
              key={st.label}
              onPress={() => open(st.section)}
              accessibilityRole="button"
              accessibilityLabel={`${st.label}: ${st.value}`}
              style={({ pressed }) => [s.stat, pressed ? { opacity: 0.6 } : null]}
            >
              <T variant="h1" align="center" style={{ fontVariant: ["tabular-nums"] }}>
                {state.loading ? " " : st.value.padStart(2, "0")}
              </T>
              <T variant="caption" tone="muted" align="center">
                {st.label}
              </T>
            </Pressable>
          ))}
        </Row>
      </View>

      {/* The member pass: who, which gym, which plan, valid until. Shown at the desk. */}
      <View style={s.pass} accessible accessibilityLabel={`Member pass for ${fullName}`}>
        {/* A light runs round the pass while the membership is active: the "valid" signal at the desk. */}
        {member?.status === "active" && d.activePlan?.status === "active" ? <BorderBeam rounded={radius.lg} /> : null}
        <Row style={{ justifyContent: "space-between" }}>
          <T variant="caption" tone="onInkMuted" numberOfLines={1} style={{ flex: 1 }}>
            {state.data?.org?.name ?? "Your gym"}
          </T>
          {member && member.status !== "active" ? (
            <Chip label={humanise(member.status)} tone="warning" />
          ) : (
            <View style={s.passBadge}>
              <T variant="caption" style={{ color: color.onVolt }}>
                Member
              </T>
            </View>
          )}
        </Row>
        <T variant="h2" tone="onInk" numberOfLines={1} style={{ marginTop: space.lg }}>
          {fullName}
        </T>
        <T variant="small" tone="onInkMuted" numberOfLines={1}>
          {member?.email ?? session?.user.email ?? ""}
        </T>
        <Row style={{ marginTop: space.lg, justifyContent: "space-between" }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T variant="caption" tone="onInkMuted">
              Plan
            </T>
            <T variant="smallStrong" tone="onInk" numberOfLines={1}>
              {d.activePlan?.plan_name ?? "None on file"}
            </T>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <T variant="caption" tone="onInkMuted">
              {member?.member_code ? "Member code" : "Valid until"}
            </T>
            <T variant="smallStrong" tone="onInk" style={{ fontVariant: ["tabular-nums"] }}>
              {member?.member_code ?? (d.activePlan ? shortDate(d.activePlan.end_date) : "—")}
            </T>
          </View>
        </Row>
      </View>

      {/* A cached copy is still readable offline, but money and plans must say
          how old the copy is before the member acts on it. */}
      {state.error ? (
        <Card>
          <Row gap={space.sm}>
            <Ionicons name="cloud-offline-outline" size={18} color={color.warning} />
            <T variant="small" tone="warning" style={{ flex: 1 }} accessibilityLiveRegion="polite">
              {state.error}
            </T>
          </Row>
          <Button label="Try again" variant="secondary" compact onPress={state.reload} style={{ marginTop: space.md }} />
        </Card>
      ) : null}

      {member ? <PendingWrites memberId={member.id} organizationId={member.organization_id} tick={0} /> : null}

      <Group label="Membership">
        <ListRow
          first
          icon="card-outline"
          label="Plan and dates"
          value={!d.activePlan ? "None" : d.left == null ? humanise(d.activePlan.status) : d.left < 0 ? "Expired" : `${d.left} days left`}
          chevron
          onPress={() => open("membership")}
        />
        <ListRow
          icon="wallet-outline"
          label="Payments and invoices"
          value={state.loading ? undefined : d.outstanding > 0 ? `${formatMoney(d.outstanding, d.currency)} due` : "All paid"}
          valueTone={d.outstanding > 0 ? "warning" : undefined}
          chevron
          onPress={() => open("payments")}
        />
        <ListRow icon="footsteps-outline" label="Visit history" chevron onPress={() => open("visits")} />
        <ListRow
          icon="body-outline"
          label="Body and progress"
          value={d.latestWeight != null ? `${d.latestWeight} kg` : undefined}
          chevron
          onPress={() => open("body")}
        />
      </Group>

      <Group label="Your training">
        <ListRow first icon="calculator-outline" label="Fitness tools" chevron onPress={() => router.push("/tools")} />
        <ListRow
          icon="options-outline"
          label="Training setup"
          value={prefs ? `${prefs.daysPerWeek} days` : undefined}
          chevron
          onPress={() => open("setup")}
        />
      </Group>

      <Group label="Manage">
        <ListRow
          first
          icon="color-palette-outline"
          label="Appearance"
          value={MODE_LABEL[theme.mode]}
          chevron
          onPress={() => {
            haptic.selection();
            setSheet(true);
          }}
        />
      </Group>

      <Group label="Support">
        <ListRow first icon="chatbubbles-outline" label="Ask Plus" detail="Help with the app, training and food" chevron onPress={() => router.push("/assistant")} />
        <ListRow
          icon="shield-checkmark-outline"
          label="Privacy policy"
          chevron
          onPress={() => void Linking.openURL("https://twoplus.fit/privacy")}
        />
      </Group>

      <Group label="More">
        <ListRow first icon="person-outline" label="Account settings" detail="Export, withdraw consent, delete" chevron onPress={() => open("account")} />
      </Group>

      <Group>
        <ListRow first icon="log-out-outline" label="Sign out" onPress={() => void confirmSignOut()} />
      </Group>

      <View style={{ alignItems: "center", gap: 2, marginTop: space.sm }}>
        <T variant="h3" tone="faint">TwoPlus</T>
        <T variant="caption" tone="faint">v{Constants.expoConfig?.version ?? ""}</T>
        <T variant="caption" tone="faint" align="center" style={{ marginTop: space.sm }}>
          Ask your gym to correct any detail on this page.
        </T>
      </View>

      <AppearanceSheet visible={sheet} onClose={() => setSheet(false)} />
    </Screen>
  );
}

/** A labelled group of rows, District-style: small sentence-case label, one rounded card. */
function Group({ label, children }: { label?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      {label ? (
        <T variant="smallStrong" tone="muted" style={{ paddingHorizontal: space.xs }}>
          {label}
        </T>
      ) : null}
      <View style={s.group}>{children}</View>
    </View>
  );
}

/** Appearance as a bottom sheet, opened from its row, the way District does it. */
function AppearanceSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.scrim} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close appearance" />
      <View style={[s.sheet, { paddingBottom: insets.bottom + space.lg }]}>
        <Row style={{ justifyContent: "space-between", marginBottom: space.md }}>
          <T variant="h2">Appearance</T>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={12}>
            <Ionicons name="close" size={24} color={color.textMuted} />
          </Pressable>
        </Row>
        <AppearanceCard />
        <Button label="Done" onPress={onClose} style={{ marginTop: space.lg }} />
      </View>
    </Modal>
  );
}

/** One section of the member's record on its own page, reached from a hub row. */
export function ProfileSection() {
  const { member } = useAuth();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ section?: string }>();
  const section = (params.section && params.section in TITLES ? params.section : "membership") as Section;
  const d = useProfileData();
  const { state } = d;
  const { currency, openInvoices, outstanding, spend } = d;
  // Bumped when the Body pane queues a check-in, so the pending card re-reads the queue.
  const [pendingTick, setPendingTick] = useState(0);

  return (
    <Screen
      refreshing={state.refreshing}
      onRefresh={() => {
        void state.refresh();
      }}
      contentStyle={{ paddingBottom: tabBarSpace(insets.bottom) }}
    >
      <View style={{ paddingTop: space.sm, gap: space.xs }}>
        <BackButton label="You" />
        <T variant="h1">{TITLES[section]}</T>
      </View>

      {state.error && section !== "setup" && section !== "account" ? (
        <Card>
          <Row gap={space.sm}>
            <Ionicons name="cloud-offline-outline" size={18} color={color.warning} />
            <T variant="small" tone="warning" style={{ flex: 1 }} accessibilityLiveRegion="polite">
              {state.error}
            </T>
          </Row>
          <Button label="Try again" variant="secondary" compact onPress={state.reload} style={{ marginTop: space.md }} />
        </Card>
      ) : null}

      {section === "setup" ? (
        <TrainingSetup />
      ) : section === "account" ? (
        <AccountSettings />
      ) : state.loading ? (
        <Skeleton height={200} />
      ) : section === "membership" ? (
        state.data?.memberships.length ? (
          state.data.memberships.map((m) => (
            <Card key={m.id}>
              <Row style={{ justifyContent: "space-between" }}>
                <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1, paddingRight: space.sm }}>
                  {m.plan_name ?? "Membership"}
                </T>
                <Chip label={humanise(m.status)} tone={m.status === "active" ? "success" : "surface"} />
              </Row>
              <Row style={{ justifyContent: "space-between", marginTop: space.md }}>
                <View>
                  <T variant="caption" tone="faint">
                    Started
                  </T>
                  <T variant="small">{shortDate(m.start_date)}</T>
                </View>
                <View>
                  <T variant="caption" tone="faint">
                    Ends
                  </T>
                  <T variant="small">{shortDate(m.end_date)}</T>
                </View>
                <View>
                  <T variant="caption" tone="faint">
                    Price
                  </T>
                  <T variant="small">
                    {m.price_minor != null ? formatMoney(m.price_minor, currency) : "—"}
                  </T>
                </View>
              </Row>
            </Card>
          ))
        ) : (
          <EmptyState
            compact
            icon="card-outline"
            title="No membership on file"
            body="Once the desk starts a membership it will appear here with its dates and price."
          />
        )
      ) : section === "payments" ? (
        state.data?.payments.length || openInvoices.length ? (
          <>
            <Card>
              <Row gap={space.lg}>
                <Stat label="Paid (verified)" value={formatMoney(spend, currency)} tone="accent" />
                <Stat
                  label="Outstanding"
                  value={openInvoices.length ? formatMoney(outstanding, currency) : "—"}
                  tone={outstanding > 0 ? "warning" : "text"}
                />
              </Row>
              <T variant="caption" tone="faint" style={{ marginTop: space.sm }}>
                {openInvoices.length
                  ? "Outstanding is invoice totals minus payments your gym has verified. Pending entries count once the desk confirms them."
                  : "No invoices from your gym on record. Ask the desk if you expect to owe anything."}
              </T>
            </Card>
            {openInvoices.map((inv) => {
              const due = invoiceBalance(inv);
              return (
                <Card key={inv.id}>
                  <Row style={{ justifyContent: "space-between" }}>
                    <View style={{ flex: 1, paddingRight: space.sm }}>
                      <T variant="smallStrong">{inv.invoice_number}</T>
                      <T variant="caption" tone="faint" style={{ marginTop: 2 }}>
                        Issued {shortDate(inv.issued_on)}
                        {inv.due_on ? ` · due ${shortDate(inv.due_on)}` : ""} · total {formatMoney(inv.total_minor, currency)}
                      </T>
                    </View>
                    <View style={{ alignItems: "flex-end" }}>
                      <T variant="bodyStrong" tone={due > 0 ? "warning" : "success"}>
                        {due > 0 ? formatMoney(due, currency) : "Settled"}
                      </T>
                      {due > 0 ? <T variant="caption" tone="faint">to pay</T> : null}
                    </View>
                  </Row>
                </Card>
              );
            })}
            {state.data?.payments.length ? (
            <Card>
            {(state.data?.payments ?? []).map((p, i) => (
              <View key={p.id}>
                {i > 0 ? <Divider /> : null}
                <Row style={{ justifyContent: "space-between", paddingVertical: space.sm }}>
                  <View style={{ flex: 1, paddingRight: space.sm }}>
                    <T variant="small">{p.description ?? humanise(p.method)}</T>
                    <T variant="caption" tone="faint" style={{ marginTop: 2 }}>
                      {shortDate(p.paid_on)} · {humanise(p.method)}
                    </T>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <T variant="bodyStrong">{formatMoney(p.amount_minor, p.currency ?? "INR")}</T>
                    <Chip
                      label={humanise(p.status)}
                      tone={p.status === "paid" ? "success" : p.status === "pending" ? "warning" : "surface"}
                    />
                  </View>
                </Row>
              </View>
            ))}
            </Card>
            ) : null}
          </>
        ) : (
          <EmptyState
            compact
            icon="receipt-outline"
            title="No payments yet"
            body="Every fee the desk records against your membership will show up here as a receipt."
          />
        )
      ) : section === "visits" ? (
        state.data?.attendance.length ? (
          <>
            <Card>
              <Row gap={space.lg}>
                <Stat label="Streak" value={String(streakFrom(state.data.attendance.map((a) => a.check_in)))} unit="days" tone="accent" />
                <Stat label="Recent" value={String(state.data.attendance.length)} unit="visits" />
              </Row>
            </Card>
            {state.data.attendance.slice(0, 30).map((a) => (
              <Card key={a.id}>
                <Row style={{ justifyContent: "space-between" }}>
                  <View>
                    <T variant="small">{shortDate(a.check_in)}</T>
                    <T variant="caption" tone="faint" style={{ marginTop: 2 }}>
                      {humanise(a.method)}
                    </T>
                  </View>
                  <T variant="caption" tone="muted">
                    {a.check_out ? "Checked out" : "In gym"}
                  </T>
                </Row>
              </Card>
            ))}
          </>
        ) : (
          <EmptyState
            compact
            icon="calendar-outline"
            title="No visits recorded"
            body="Check in at the desk and your visits will build up here."
          />
        )
      ) : section === "body" ? (
        <BodyPane
          measurements={state.data?.measurements ?? []}
          memberId={member?.id ?? ""}
          organizationId={member?.organization_id ?? ""}
          onSaved={() => {
            void state.refresh();
            setPendingTick((t) => t + 1);
          }}
          onQueued={() => setPendingTick((t) => t + 1)}
        />
      ) : null}

      {/* No progress photos of under-18s: the database refuses them too (migration 0019). */}
      {section === "body" && member && !isMinor(member.date_of_birth, dayKey()) ? (
        <ProgressPhotos organizationId={member.organization_id} memberId={member.id} />
      ) : null}

      {member && section === "body" ? (
        <PendingWrites memberId={member.id} organizationId={member.organization_id} tick={pendingTick} />
      ) : null}
    </Screen>
  );
}

/** One settings row: icon, label, and a chevron when it opens somewhere. */
function Choice<K extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { key: K; label: string }[];
  value: K;
  onChange: (next: K) => void;
}) {
  return (
    <View style={{ gap: space.sm }} accessible={false}>
      <T variant="caption" tone="faint">{label}</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs }}>
        {options.map((o) => {
          const on = o.key === value;
          return (
            <Pressable
              key={o.key}
              onPress={() => {
                haptic.selection();
                onChange(o.key);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${label}: ${o.label}`}
              style={{
                minHeight: HIT,
                justifyContent: "center",
                paddingHorizontal: space.lg,
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: on ? color.accentSoft : color.line,
                backgroundColor: on ? color.accentSoft : color.surface,
              }}
            >
              <T variant="smallStrong" tone={on ? "accent" : "muted"}>{o.label}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Theme picker: look (solid or glass) and light, dark or match the phone. Saved on this device only. */
function AppearanceCard() {
  return (
    <Card style={{ gap: space.lg }}>
      <View style={{ gap: space.sm }} accessible={false}>
        <T variant="caption" tone="faint">Colour</T>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs }}>
          {PALETTE_ORDER.map((key) => {
            const on = key === theme.palette;
            return (
              <Pressable
                key={key}
                onPress={() => {
                  haptic.selection();
                  applyTheme(theme.style, theme.mode, key);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`Colour: ${PALETTE_NAMES[key]}`}
                style={{
                  minHeight: HIT,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: space.xs,
                  paddingHorizontal: space.md,
                  borderRadius: radius.pill,
                  borderWidth: 2,
                  borderColor: on ? color.text : color.line,
                  backgroundColor: color.surface,
                }}
              >
                <View style={{ flexDirection: "row" }}>
                  {PALETTES[key].swatch.map((c, i) => (
                    <View
                      key={c}
                      style={{
                        width: 16,
                        height: 16,
                        borderRadius: radius.pill,
                        backgroundColor: c,
                        borderWidth: 1,
                        borderColor: color.line,
                        marginLeft: i === 0 ? 0 : -6,
                      }}
                    />
                  ))}
                </View>
                <T variant="smallStrong" tone={on ? "text" : "muted"}>{PALETTE_NAMES[key]}</T>
              </Pressable>
            );
          })}
        </View>
      </View>
      <Choice<ThemeStyle>
        label="Look"
        options={[
          { key: "solid", label: "Solid" },
          { key: "glass", label: "Glass" },
        ]}
        value={theme.style}
        onChange={(next) => applyTheme(next, theme.mode)}
      />
      <Choice<ThemeMode>
        label="Mode"
        options={[
          { key: "light", label: "Light" },
          { key: "dark", label: "Dark" },
          { key: "system", label: "Match phone" },
        ]}
        value={theme.mode}
        onChange={(next) => applyTheme(theme.style, next)}
      />
    </Card>
  );
}

function ListRow({
  icon,
  label,
  detail,
  onPress,
  danger,
  chevron,
  busy,
  first,
  value,
  valueTone,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  detail?: string;
  value?: string;
  valueTone?: "warning";
  onPress: () => void;
  danger?: boolean;
  chevron?: boolean;
  busy?: boolean;
  first?: boolean;
}) {
  return (
    <Pressable
      onPress={busy ? undefined : onPress}
      accessibilityRole="button"
      accessibilityState={{ busy: !!busy }}
      android_ripple={{ color: color.line }}
      style={({ pressed }) => [
        { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 52, paddingHorizontal: space.lg },
        first ? null : { borderTopWidth: 1, borderTopColor: color.line },
        pressed ? { backgroundColor: color.line } : null,
      ]}
    >
      <Ionicons name={icon} size={19} color={danger ? color.danger : color.textMuted} />
      <View style={{ flex: 1 }}>
        <T variant="body" style={{ color: danger ? color.danger : color.text }}>
          {label}
        </T>
        {detail ? (
          <T variant="caption" tone="faint">
            {detail}
          </T>
        ) : null}
      </View>
      {value ? (
        <T variant="small" tone={valueTone ?? "muted"} numberOfLines={1} style={{ maxWidth: "45%" }}>
          {value}
        </T>
      ) : null}
      {busy ? (
        <ActivityIndicator color={color.textMuted} />
      ) : chevron ? (
        <Ionicons name="chevron-forward" size={17} color={color.textFaint} />
      ) : null}
    </Pressable>
  );
}

/**
 * Writes made while offline, kept per member on this phone. Replaying goes
 * through the same server calls as a live save, and each one is idempotent
 * (set upsert, measurement upsert on member/day, booking dedupe), so a retry
 * can only rewrite the row it names, never add a second one.
 */
function PendingWrites({
  memberId,
  organizationId,
  tick,
}: {
  memberId: string;
  organizationId: string;
  tick: number;
}) {
  const [queued, setQueued] = useState<OutboxItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setQueued(await readOutbox(memberId));
  }, [memberId]);

  useEffect(() => {
    void load();
  }, [load, tick]);

  async function retry() {
    setBusy(true);
    setErr(null);
    const { left, error } = await replayPending(memberId, organizationId);
    setQueued(left);
    setErr(error);
    setBusy(false);
  }

  if (!queued.length) return null;

  return (
    <>
      <SectionHeader title="Waiting to sync" />
      <Card>
        <T variant="caption" tone="muted">
          {queued.length === 1 ? "1 change is" : `${queued.length} changes are`} waiting to reach your gym. They stay
          on this phone until they send, oldest first.
        </T>
        <View style={{ marginTop: space.md, gap: space.xs }}>
          {queued.map((p) => (
            <T key={p.key} variant="small">
              {p.label}
              {p.kind === "class-book" ? " · the seat is not held until your gym confirms" : ""}
            </T>
          ))}
        </View>
        {err ? (
          <T variant="caption" tone="danger" style={{ marginTop: space.sm }}>
            {err}
          </T>
        ) : null}
        <Button
          label={busy ? "Sending…" : "Try again"}
          compact
          loading={busy}
          onPress={() => void retry()}
          style={{ marginTop: space.md }}
        />
      </Card>
    </>
  );
}

/** Goal, experience, days and units: the member's own training preferences, saved per device. */
function TrainingSetup() {
  const { member } = useAuth();
  const { prefs, save } = usePrefs(member?.id);
  if (!prefs) return <Skeleton height={200} />;
  return (
    <Card style={{ gap: space.lg }}>
      <Choice
        label="Goal"
        options={GOALS.map((g) => ({ key: g.key, label: g.label }))}
        value={prefs.goal}
        onChange={(goal) => void save({ ...prefs, goal })}
      />
      <Choice
        label="Experience"
        options={EXPERIENCES.map((e) => ({ key: e.key, label: e.label }))}
        value={prefs.experience}
        onChange={(experience) => void save({ ...prefs, experience })}
      />
      <Choice
        label="Days a week"
        options={DAY_CHOICES.map((d) => ({ key: String(d), label: `${d}` }))}
        value={String(prefs.daysPerWeek)}
        onChange={(v) => void save({ ...prefs, daysPerWeek: clampDays(Number(v)) })}
      />
      <Choice
        label="Units"
        options={UNITS.map((u) => ({ key: u.key, label: u.label }))}
        value={prefs.units}
        onChange={(units) => void save({ ...prefs, units })}
      />
      <T variant="caption" tone="faint">
        {goalLabel(prefs.goal)} · {prefs.daysPerWeek} days a week. Saved on this phone; your plan and nudges follow it.
      </T>
    </Card>
  );
}

/**
 * Account settings on their own page. Export shares a JSON file; deletion sits
 * behind a typed confirmation, using the same RPC as the web app.
 */
function AccountSettings() {
  const { signOut } = useAuth();
  const [confirm, setConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [working, setWorking] = useState<"" | "export" | "delete">("");

  async function doExport() {
    setWorking("export");
    try {
      const json = await exportMyData();
      const name = `twoplus-my-data-${new Date().toISOString().slice(0, 10)}.json`;
      const { File, Paths } = await import("expo-file-system");
      const { shareAsync } = await import("expo-sharing");
      const file = new File(Paths.cache, name);
      file.write(json);
      await shareAsync(file.uri, { mimeType: "application/json", dialogTitle: name });
    } catch (e) {
      Alert.alert("Export failed", e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setWorking("");
    }
  }

  function doDelete() {
    setWorking("delete");
    void (async () => {
      try {
        await deleteMyAccount();
        // The server-side delete also revokes the session. Clear what the
        // device kept (offline cache, meals, water) before signing out, so
        // the next account on a shared phone is never served this one's data.
        await wipeLocalMemberData();
        await signOut();
      } catch (e) {
        Alert.alert("Could not delete", e instanceof Error ? e.message : "Something went wrong.");
        setWorking("");
      }
    })();
  }

  const ready = confirm.trim().toUpperCase() === "DELETE";

  return (
    <>
      <Group label="Your data">
        <ListRow
          first
          icon="download-outline"
          label="Export my data"
          detail="A JSON file of everything the app holds about you"
          busy={working === "export"}
          onPress={() => void doExport()}
        />
      </Group>
      <Group label="Leave TwoPlus">
        <ListRow
          first
          icon="ban-outline"
          label="Withdraw consent"
          detail="Erases your data, like deleting the account"
          danger
          onPress={() => {
            setDeleting(true);
            setConfirm("");
          }}
        />
        <ListRow
          icon={deleting ? "close-outline" : "trash-outline"}
          label={deleting ? "Keep my account" : "Delete account"}
          danger={!deleting}
          onPress={() => {
            setDeleting((v) => !v);
            setConfirm("");
          }}
        />
        {deleting ? (
          <View style={{ padding: space.lg, paddingTop: space.sm, gap: space.sm }}>
            <T variant="small" tone="muted">
              This erases your training log, measurements, bookings, photos and this sign-in. Payments and invoices
              stay with your gym as its financial records. It cannot be undone.
            </T>
            <TextInput
              value={confirm}
              onChangeText={setConfirm}
              autoCapitalize="characters"
              autoCorrect={false}
              placeholder="Type DELETE to confirm"
              placeholderTextColor={color.textFaint}
              accessibilityLabel="Type DELETE to confirm account deletion"
              style={{
                ...glass.well,
                minHeight: 46,
                borderRadius: radius.md,
                borderColor: ready ? color.danger : glass.well.borderColor,
                paddingHorizontal: space.md,
                color: color.text,
              }}
            />
            <Button
              label="Delete my account"
              variant="danger"
              loading={working === "delete"}
              disabled={!ready || working === "export"}
              onPress={doDelete}
            />
          </View>
        ) : null}
      </Group>
    </>
  );
}

/**
 * The Body pane: a self-service weight check-in plus the gym's history.
 * Migration 0015 grants members insert/update on their own measurement rows,
 * so this writes directly; every other field stays coach/desk-owned.
 */
function BodyPane({
  measurements,
  memberId,
  organizationId,
  onSaved,
  onQueued,
}: {
  measurements: Measurement[];
  memberId: string;
  organizationId: string;
  onSaved: () => void;
  onQueued: () => void;
}) {
  const latest = measurements[0] ?? null;
  const previous = measurements[1] ?? null;
  const delta =
    latest?.weight_kg != null && previous?.weight_kg != null
      ? Number(latest.weight_kg) - Number(previous.weight_kg)
      : null;

  const [weight, setWeight] = useState(latest?.weight_kg != null ? String(Number(latest.weight_kg)) : "");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function save() {
    const w = Number(weight);
    if (!Number.isFinite(w) || w < 20 || w > 400) {
      setErr("Enter a weight between 20 and 400 kg.");
      return;
    }
    setSaving(true);
    setErr(null);
    setMsg(null);
    try {
      await addMeasurement({
        memberId,
        organizationId,
        weightKg: w,
        heightCm: latest?.height_cm ?? null,
      });
      setMsg("Check-in saved.");
      haptic.success();
      onSaved();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not save the check-in.";
      if (isNetworkError(message)) {
        // Queued with today's date, so a replay tomorrow still lands on today.
        try {
          const next = withPendingMeasurement(await readOutbox(memberId), {
            measuredOn: dayKey(),
            weightKg: w,
            heightCm: latest?.height_cm ?? null,
          });
          await writeOutbox(memberId, next);
          setMsg("No connection: the check-in is saved on this phone and will sync when you are back online.");
          onQueued();
          haptic.warning();
        } catch (qe) {
          setErr(qe instanceof Error ? qe.message : "Could not queue the check-in.");
        }
      } else {
        setErr(message);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Card>
        {latest ? (
        <Row style={{ justifyContent: "space-between" }}>
          <View>
            <T variant="caption" tone="faint">Latest weight</T>
            <T variant="h2">
              {latest?.weight_kg != null ? `${Number(latest.weight_kg)} kg` : "—"}
            </T>
          </View>
          {delta != null && Math.abs(delta) >= 0.1 ? (
            <Chip
              label={`${delta > 0 ? "+" : ""}${delta.toFixed(1)} kg`}
              tone={delta < 0 ? "success" : "warning"}
            />
          ) : null}
        </Row>
        ) : null}
        {latest ? (
          <T variant="caption" tone="faint" style={{ marginTop: space.sm, marginBottom: space.lg }}>
            Measured {shortDate(latest.measured_on)}
            {latest.body_fat_pct != null ? ` · ${Number(latest.body_fat_pct)}% fat` : ""}
          </T>
        ) : null}

        <Row gap={space.sm}>
          <View style={{ flex: 1, gap: 4 }}>
            <T variant="caption" tone="faint">Weight today (kg)</T>
            <TextInput
              value={weight}
              onChangeText={setWeight}
              keyboardType="decimal-pad"
              selectTextOnFocus
              accessibilityLabel="Weight today in kilograms"
              style={{
                ...glass.well,
                minHeight: 48,
                borderRadius: radius.md,
                paddingHorizontal: space.md,
                color: color.text,
              }}
            />
          </View>
          <View style={{ justifyContent: "flex-end", width: 120 }}>
            <Button label={saving ? "Saving…" : "Check in"} compact loading={saving} onPress={() => void save()} />
          </View>
        </Row>
        {msg ? (
          <T variant="caption" tone="success" style={{ marginTop: space.sm }} accessibilityLiveRegion="polite">
            {msg}
          </T>
        ) : null}
        {err ? (
          <T variant="caption" tone="danger" style={{ marginTop: space.sm }} accessibilityLiveRegion="polite">
            {err}
          </T>
        ) : null}
      </Card>

      {measurements.length > 1 ? (
        <>
          <SectionHeader title="Trend" />
          <Card>
            <VolumeBars
              points={measurements
                .slice(0, 8)
                .filter((m) => m.weight_kg != null)
                .reverse()
                .map((m) => ({ label: shortDate(m.measured_on), value: Number(m.weight_kg) }))}
              unit="kg"
              fromMin
              summary={measurements[0]?.weight_kg != null ? `${Number(measurements[0].weight_kg)} kg now` : undefined}
            />
          </Card>
          <SectionHeader title="History" />
          {measurements.slice(1, 12).map((m) => (
            <Card key={m.id}>
              <Row style={{ justifyContent: "space-between" }}>
                <T variant="small">{shortDate(m.measured_on)}</T>
                <T variant="caption" tone="faint">
                  {m.weight_kg != null ? `${Number(m.weight_kg)} kg` : "—"}
                </T>
              </Row>
            </Card>
          ))}
        </>
      ) : null}
      {measurements.length === 0 ? (
        <EmptyState
          compact
          icon="body-outline"
          title="No measurements yet"
          body="Log your first weight above; anything your coach records will appear here too."
        />
      ) : null}
    </>
  );
}

/**
 * Private progress photos. Stored in the gym's private bucket under the
 * member's own folder; links are signed for ten minutes and never cached, so
 * an expired link just means "pull to refresh".
 */
function ProgressPhotos({ organizationId, memberId }: { organizationId: string; memberId: string }) {
  const photos = useAsync(() => getProgressPhotos(organizationId, memberId), [organizationId, memberId]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function add(fromCamera: boolean) {
    setErr(null);
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setErr(
        fromCamera
          ? "Camera access is off for TwoPlus. You can still choose a photo from your library, or allow the camera in system settings."
          : "Photo access is off for TwoPlus. Allow it in system settings to attach a picture.",
      );
      return;
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.7 };
    const res = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled || !res.assets?.[0]) return;
    setBusy(true);
    try {
      await uploadProgressPhoto({ organizationId, memberId, uri: res.assets[0].uri, mimeType: res.assets[0].mimeType });
      haptic.success();
      await photos.reload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not save that photo.");
    } finally {
      setBusy(false);
    }
  }

  function remove(p: { id: string; storage_path: string }) {
    Alert.alert("Delete this photo?", "It is removed from your gym's storage too. This cannot be undone.", [
      { text: "Keep", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () =>
          void (async () => {
            setErr(null);
            try {
              await deleteProgressPhoto(p);
            } catch (e) {
              setErr(e instanceof Error ? e.message : "Could not delete that photo.");
            }
            await photos.reload();
          })(),
      },
    ]);
  }

  return (
    <>
      <SectionHeader title="Progress photos" />
      <Card>
        <T variant="caption" tone="muted">
          Private to you and your gym's staff. Your data export lists them but does not contain the images.
        </T>
        <Row gap={space.sm} style={{ marginTop: space.md }}>
          <Button label="Take photo" icon="camera-outline" variant="secondary" compact loading={busy} onPress={() => void add(true)} style={{ flex: 1 }} />
          <Button label="Choose" icon="images-outline" variant="secondary" compact disabled={busy} onPress={() => void add(false)} style={{ flex: 1 }} />
        </Row>
        {err ? <T variant="caption" tone="danger" style={{ marginTop: space.sm }}>{err}</T> : null}
      </Card>
      {photos.loading ? (
        <Skeleton height={120} />
      ) : photos.error ? (
        <EmptyState compact icon="cloud-offline-outline" title="Photos unavailable" body={photos.error} action="Try again" onAction={photos.reload} />
      ) : photos.data?.length ? (
        <Row gap={space.sm} style={{ flexWrap: "wrap" }}>
          {photos.data.map((p) => (
            <Pressable
              key={p.id}
              onLongPress={() => remove(p)}
              accessibilityRole="imagebutton"
              accessibilityLabel={`Progress photo from ${shortDate(p.taken_on)}. Long press to delete.`}
              accessibilityActions={[{ name: "delete", label: "Delete photo" }]}
              onAccessibilityAction={(e) => {
                if (e.nativeEvent.actionName === "delete") remove(p);
              }}
              style={{ width: "31%", aspectRatio: 3 / 4, borderRadius: radius.md, overflow: "hidden", backgroundColor: color.surfaceRaised }}
            >
              {/* Signed URLs change on every load, so cache by photo id. Memory only: a private photo never lands on disk where the next account on a shared phone could reach it. */}
              {p.url ? (
                <Image
                  source={{ uri: p.url, cacheKey: `progress-${p.id}` }}
                  recyclingKey={p.id}
                  style={{ flex: 1 }}
                  contentFit="cover"
                  cachePolicy="memory"
                />
              ) : (
                <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: space.xs }}>
                  <T variant="caption" tone="faint" align="center">Link expired, pull to refresh</T>
                </View>
              )}
              <View style={{ position: "absolute", left: 4, bottom: 4, backgroundColor: color.glass, borderRadius: 6, paddingHorizontal: 4 }}>
                <T variant="caption">{shortDate(p.taken_on)}</T>
              </View>
            </Pressable>
          ))}
        </Row>
      ) : (
        <T variant="caption" tone="faint">No progress photos yet.</T>
      )}
    </>
  );
}

const s = themed(() => StyleSheet.create({
  pass: {
    ...inkCard,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    padding: space.xl,
  },
  passBadge: {
    backgroundColor: color.volt,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  hero: {
    alignItems: "center",
    paddingTop: space.xl,
    paddingBottom: space.lg,
    paddingHorizontal: space.lg,
    borderRadius: radius.xl,
    borderCurve: "continuous",
    overflow: "hidden",
  },
  heroAvatar: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: color.volt,
    alignItems: "center",
    justifyContent: "center",
  },
  stat: {
    minWidth: 84,
    minHeight: HIT,
    alignItems: "center",
  },
  group: {
    ...glass.pane,
    borderRadius: radius.lg,
    borderCurve: "continuous",
    overflow: "hidden",
  },
  scrim: {
    flex: 1,
    backgroundColor: color.sheetScrim,
  },
  sheet: {
    backgroundColor: color.surfaceSolid,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: space.lg,
  },
  passAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: color.volt,
    alignItems: "center",
    justifyContent: "center",
  },
}));
