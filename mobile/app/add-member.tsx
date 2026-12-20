import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "../src/lib/auth";
import { useAsync } from "../src/lib/useAsync";
import { canSee, useStaffAccess } from "../src/lib/staff";
import { addDaysKey, addDeskMember, listPlans } from "../src/lib/desk";
import { dayKey, shortDate } from "../src/lib/format";
import { haptic } from "../src/lib/feedback";
import { toast } from "../src/components/effects";
import { Button, Card, Chip, EmptyState, Field, Row, Screen, Skeleton, T } from "../src/components/ui";
import { space } from "../src/lib/theme";

/** Add a member at the desk: name, contact, and an optional first plan. */
export default function AddMemberScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const access = useStaffAccess(session?.user.id);
  const see = access ? canSee(access.role) : null;

  const plansState = useAsync(async () => (access ? listPlans(access.orgId) : []), [access?.orgId]);
  const plans = plansState.data ?? [];

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [start, setStart] = useState(() => dayKey());
  const [planId, setPlanId] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ firstName?: string; phone?: string; start?: string }>({});
  const [busy, setBusy] = useState(false);

  const plan = plans.find((p) => p.id === planId) ?? null;
  const startOk = /^\d{4}-\d{2}-\d{2}$/.test(start);

  if (!access || !see?.desk) {
    return (
      <Screen edges={["top", "bottom"]}>
        <Button
          label="Back"
          icon="chevron-back"
          variant="ghost"
          compact
          onPress={() => router.back()}
          style={{ alignSelf: "flex-start" }}
        />
        <EmptyState icon="business-outline" title="Staff only" body="Adding members is for the desk team." />
      </Screen>
    );
  }

  async function submit() {
    if (!access || busy) return;
    const next: { firstName?: string; phone?: string; start?: string } = {};
    if (!firstName.trim()) next.firstName = "First name is required";
    if (!phone.trim()) next.phone = "Phone is required";
    if (!startOk) next.start = "Use YYYY-MM-DD";
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      const id = await addDeskMember(access.orgId, {
        firstName,
        lastName,
        phone,
        email,
        plan,
        start,
      });
      haptic.success();
      toast(`${firstName.trim()} added`);
      router.replace(`/member/${id}`);
    } catch (e) {
      haptic.warning();
      toast(e instanceof Error ? e.message : "Could not add the member", "warning");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <Button
        label="Back"
        icon="chevron-back"
        variant="ghost"
        compact
        onPress={() => router.back()}
        style={{ alignSelf: "flex-start" }}
      />

      <View style={{ gap: 2 }}>
        <T variant="caption" tone="faint" numberOfLines={1}>
          {access.orgName}
        </T>
        <T variant="h1">Add member</T>
      </View>

      <Card>
        <Field
          label="First name"
          value={firstName}
          onChangeText={(t) => {
            setFirstName(t);
            if (errors.firstName) setErrors({ ...errors, firstName: undefined });
          }}
          error={errors.firstName}
          autoCapitalize="words"
          editable={!busy}
        />
        <Field
          label="Last name"
          value={lastName}
          onChangeText={setLastName}
          autoCapitalize="words"
          editable={!busy}
          style={{ marginTop: space.sm }}
        />
        <Field
          label="Phone"
          value={phone}
          onChangeText={(t) => {
            setPhone(t);
            if (errors.phone) setErrors({ ...errors, phone: undefined });
          }}
          error={errors.phone}
          keyboardType="phone-pad"
          editable={!busy}
          style={{ marginTop: space.sm }}
        />
        <Field
          label="Email (optional)"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!busy}
          style={{ marginTop: space.sm }}
        />
        <Field
          label="Start date (YYYY-MM-DD)"
          value={start}
          onChangeText={(t) => {
            setStart(t);
            if (errors.start) setErrors({ ...errors, start: undefined });
          }}
          error={errors.start}
          editable={!busy}
          style={{ marginTop: space.sm }}
        />
      </Card>

      <Card>
        <T variant="smallStrong" tone="muted">
          Plan
        </T>
        {plansState.loading ? (
          <Skeleton height={32} style={{ marginTop: space.sm }} />
        ) : (
          <Row gap={space.sm} style={{ flexWrap: "wrap", marginTop: space.sm }}>
            <ChoiceChip
              label="No plan yet"
              on={planId === null}
              onPress={() => {
                if (!busy) setPlanId(null);
              }}
            />
            {plans.map((p) => (
              <ChoiceChip
                key={p.id}
                label={p.name}
                on={planId === p.id}
                onPress={() => {
                  if (!busy) setPlanId(p.id);
                }}
              />
            ))}
          </Row>
        )}
        {plan && startOk ? (
          <T variant="small" tone="muted" style={{ marginTop: space.sm }}>
            Ends {shortDate(addDaysKey(start, plan.duration_days))}
          </T>
        ) : null}
      </Card>

      <Button label="Add member" loading={busy} disabled={busy} onPress={() => void submit()} />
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
