import React, { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../../src/lib/auth";
import { useAsync } from "../../src/lib/useAsync";
import {
  canSee,
  checkInGymMember,
  getGymToday,
  getMyTrainees,
  searchGymMembers,
  useStaffAccess,
  type StaffMemberRow,
} from "../../src/lib/staff";
import { formatMoney, humanise, shortDate } from "../../src/lib/format";
import { haptic } from "../../src/lib/feedback";
import { toast } from "../../src/components/effects";
import { NumberTicker } from "../../src/components/effects";
import { Button, Card, Chip, ContactButtons, EmptyState, Field, Row, Screen, SectionHeader, Skeleton, T } from "../../src/components/ui";
import { color, inkCard, radius, space, themed } from "../../src/lib/theme";
import { StyleSheet } from "react-native";
import { tabBarSpace } from "./_layout";


/**
 * The gym's side, for staff only: today's numbers, find and check in a member,
 * memberships ending this week with what each still owes, and a trainer's own
 * members. Every person opens their member screen, where the desk renews and collects.
 */
export default function GymScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const access = useStaffAccess(session?.user.id);
  const see = access ? canSee(access.role) : null;

  const today = useAsync(async () => (access ? getGymToday(access) : null), [access?.orgId, access?.role], undefined, {
    refetchOnFocus: true,
  });
  const trainees = useAsync(async () => (access && see?.coaching ? getMyTrainees(access) : []), [access?.orgId, access?.staffId]);

  if (!access || !see) {
    return (
      <Screen>
        <EmptyState icon="business-outline" title="Staff only" body="This tab is for the gym's staff. Ask the owner to add your account on the web desk." />
      </Screen>
    );
  }

  return (
    <Screen
      refreshing={today.refreshing}
      onRefresh={() => {
        void today.refresh();
        void trainees.refresh();
      }}
      contentStyle={{ paddingBottom: tabBarSpace(insets.bottom) }}
    >
      <Row style={{ paddingTop: space.md, justifyContent: "space-between", alignItems: "flex-start" }}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T variant="caption" tone="faint" numberOfLines={1}>
            {access.orgName}
          </T>
          <T variant="h1">Gym</T>
        </View>
        <Chip label={humanise(access.role)} tone="accent" icon="shield-checkmark-outline" />
      </Row>

      {/* Today at the gym: the ink card, like the member's Today. */}
      <View style={[s.hero, inkCard]}>
        <T variant="caption" tone="onInkMuted">
          Today at the gym
        </T>
        {today.loading && !today.data ? (
          <Skeleton height={56} style={{ marginTop: space.md, opacity: 0.4 }} />
        ) : today.error ? (
          <T variant="small" tone="onInkMuted" style={{ marginTop: space.sm }}>
            {today.error}
          </T>
        ) : (
          <Row style={{ marginTop: space.md, alignItems: "flex-end" }} gap={space.lg}>
            <HeroStat label="Check-ins" value={today.data?.checkIns ?? 0} />
            <HeroStat label="In now" value={today.data?.inside ?? 0} />
            {see.money ? (
              <HeroStat
                label={`${today.data?.paymentCount ?? 0} payments`}
                value={(today.data?.collectedMinor ?? 0) / 100}
                format={(n) => formatMoney(Math.round(n * 100))}
              />
            ) : null}
          </Row>
        )}
      </View>

      {see.desk ? <CheckInCard orgId={access.orgId} onCheckedIn={() => void today.refresh()} /> : null}

      <SectionHeader title="Ending this week" />
      {today.data && today.data.expiring.length ? (
        <Card style={{ padding: 0, gap: 0 }}>
          {today.data.expiring.map((m, i) => (
            <Row key={`${m.memberId}-${m.endDate}`} style={[s.row, i > 0 ? s.rowLine : null]} gap={space.md}>
              <OpenMember id={m.memberId} name={m.name}>
                <T variant="small" tone="muted">
                  Ends {shortDate(m.endDate)}
                </T>
                {m.dueMinor > 0 ? (
                  <T variant="smallStrong" tone="warning">
                    {formatMoney(m.dueMinor)} due
                  </T>
                ) : null}
              </OpenMember>
              {m.phone ? <ContactButtons name={m.name} phone={m.phone} /> : null}
            </Row>
          ))}
        </Card>
      ) : today.loading ? (
        <Skeleton height={64} />
      ) : (
        <EmptyState compact icon="calendar-outline" title="Nothing ends this week" body="Memberships ending in the next seven days show here, so the desk can renew them early." />
      )}

      {see.coaching ? (
        <>
          <SectionHeader title="Your members" />
          {trainees.data && trainees.data.length ? (
            <Card style={{ padding: 0, gap: 0 }}>
              {trainees.data.map((m, i) => (
                <MemberRow key={m.id} m={m} first={i === 0} />
              ))}
            </Card>
          ) : trainees.loading ? (
            <Skeleton height={64} />
          ) : (
            <EmptyState
              compact
              icon="people-outline"
              title="No members assigned to you"
              body={access.staffId ? "When the desk assigns members to you, they show here." : "Your login is not linked to a staff profile yet. The owner can link it on the web desk."}
            />
          )}
        </>
      ) : null}

      <SectionHeader title="Desk" />
      <Card style={{ padding: 0 }}>
        {[
          { show: true, icon: "people-outline", title: "Members", body: "Renew, collect, add a member", href: "/members" },
          { show: see.money, icon: "wallet-outline", title: "Money", body: "Today's takings and dues", href: "/money" },
          { show: true, icon: "chatbubbles-outline", title: "Chat", body: "Channels with members and staff", href: "/chat" },
          { show: true, icon: "grid-outline", title: "More", body: "Classes, plans, expenses, close the day", href: "/more" },
        ]
          .filter((l) => l.show)
          .map((l, i) => (
            <Pressable
              key={l.href}
              onPress={() => router.push(l.href as never)}
              accessibilityRole="button"
              accessibilityLabel={`${l.title}. ${l.body}`}
              style={[s.deskRow, i > 0 && s.rowLine]}
            >
              <View style={s.iconTile}>
                <Ionicons name={l.icon as never} size={18} color={color.text} />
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

function HeroStat({ label, value, format }: { label: string; value: number; format?: (n: number) => string }) {
  return (
    <View style={{ flexShrink: 1, minWidth: 0 }}>
      <NumberTicker value={value} format={format} variant="h1" tone="onInk" />
      <T variant="caption" tone="onInkMuted" numberOfLines={1}>
        {label}
      </T>
    </View>
  );
}

function CheckInCard({ orgId, onCheckedIn }: { orgId: string; onCheckedIn: () => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<StaffMemberRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  // Search as they type, a beat after the last key.
  useEffect(() => {
    const q = query;
    const t = setTimeout(() => {
      searchGymMembers(orgId, q)
        .then((rows) => {
          setResults(rows);
          setError(null);
        })
        .catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not search"));
    }, 250);
    return () => clearTimeout(t);
  }, [query, orgId]);

  async function checkIn(m: StaffMemberRow) {
    setBusy(m.id);
    try {
      await checkInGymMember(orgId, m.id);
      haptic.success();
      toast(`${m.first_name} checked in`);
      onCheckedIn();
    } catch (e) {
      haptic.warning();
      toast(e instanceof Error ? e.message : "Could not check in", "warning");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <T variant="h3">Check in a member</T>
      <Field
        label="Name, phone or member code"
        icon="search"
        placeholder="For example, Kabir"
        value={query}
        onChangeText={setQuery}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        error={error}
      />
      {results.map((m, i) => (
        <Row key={m.id} style={[s.row, { paddingHorizontal: 0 }, i > 0 ? s.rowLine : null]} gap={space.md}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T variant="bodyStrong" numberOfLines={1}>
              {[m.first_name, m.last_name].filter(Boolean).join(" ")}
            </T>
            <T variant="small" tone={m.status === "active" ? "muted" : "warning"} numberOfLines={1}>
              {m.member_code} · {humanise(m.status)}
            </T>
          </View>
          <Button label="Check in" compact loading={busy === m.id} disabled={!!busy} onPress={() => void checkIn(m)} />
        </Row>
      ))}
      {query.trim().length >= 2 && !results.length && !error ? (
        <T variant="small" tone="muted">
          No member matches that.
        </T>
      ) : null}
    </Card>
  );
}

/** The name end of a row: opens the member. The contact buttons sit beside it, not inside. */
function OpenMember({ id, name, children }: { id: string; name: string; children: React.ReactNode }) {
  return (
    <Pressable
      onPress={() => router.push(`/member/${id}`)}
      accessibilityRole="button"
      accessibilityLabel={`Open ${name}`}
      style={({ pressed }) => [{ flex: 1, minWidth: 0, minHeight: 44, justifyContent: "center" }, pressed ? { opacity: 0.65 } : null]}
    >
      <T variant="bodyStrong" numberOfLines={1}>
        {name}
      </T>
      {children}
    </Pressable>
  );
}

function MemberRow({ m, first }: { m: StaffMemberRow; first: boolean }) {
  const name = [m.first_name, m.last_name].filter(Boolean).join(" ");
  return (
    <Row style={[s.row, first ? null : s.rowLine]} gap={space.md}>
      <OpenMember id={m.id} name={name}>
        <T variant="small" tone="muted" numberOfLines={1}>
          {m.member_code} · {humanise(m.status)}
        </T>
      </OpenMember>
      {m.phone ? <ContactButtons name={name} phone={m.phone} /> : null}
    </Row>
  );
}

const s = themed(() =>
  StyleSheet.create({
    hero: { borderRadius: radius.lg, borderCurve: "continuous", padding: space.lg },
    row: { paddingHorizontal: space.lg, paddingVertical: space.md },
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
