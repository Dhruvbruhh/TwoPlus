import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "../src/lib/auth";
import { useAsync } from "../src/lib/useAsync";
import { canSee, useStaffAccess } from "../src/lib/staff";
import { addDaysKey, addDeskMember, listPlans, METHODS, newSaveProgress, toPaise, type PaymentMethod } from "../src/lib/desk";
import { dayKey, formatMoney, fullDate } from "../src/lib/format";
import { haptic } from "../src/lib/feedback";
import { toast } from "../src/components/effects";
import { DayPicker } from "../src/components/DayPicker";
import { BackButton, Button, Card, ChoiceChip, EmptyState, Field, Row, Screen, Skeleton, T } from "../src/components/ui";
import { space } from "../src/lib/theme";

type Errors = { firstName?: string; phone?: string; amount?: string };

/** Add a member at the desk: name, contact, and an optional first plan with its payment. */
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
  const [picking, setPicking] = useState(false);
  const [planId, setPlanId] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  // Not paid is the default: a due that was really paid is easy to spot, missing money is not.
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const [progress] = useState(newSaveProgress);
  // Set once the member is saved but a later step failed. The form locks so a retry sends the same thing.
  const [savedId, setSavedId] = useState<string | null>(null);
  const locked = busy || savedId !== null;

  const plan = plans.find((p) => p.id === planId) ?? null;
  const today = dayKey();
  const tomorrow = addDaysKey(today, 1);
  const free = /^0+(\.0+)?$/.test(amount.trim());
  const amountMinor = free ? 0 : toPaise(amount);

  if (!access || !see?.desk) {
    return (
      <Screen edges={["top", "bottom"]}>
        <BackButton />
        <EmptyState icon="business-outline" title="Staff only" body="Adding members is for the desk team." />
      </Screen>
    );
  }

  function choosePlan(id: string | null) {
    if (locked) return;
    setPlanId(id);
    const next = plans.find((p) => p.id === id);
    setAmount(next ? String(next.price_minor / 100) : "");
    setErrors((e) => ({ ...e, amount: undefined }));
    // Without a plan this is the joining date, which cannot be in the future.
    if (!next && start > today) setStart(today);
  }

  function chooseStart(key: string) {
    if (locked) return;
    setStart(key);
    setPicking(false);
  }

  async function submit() {
    if (!access || busy) return;
    const next: Errors = {};
    if (!firstName.trim()) next.firstName = "Enter a first name";
    if (!phone.trim()) next.phone = "Enter a phone number";
    else if (!/^[0-9+() -]{6,20}$/.test(phone.trim())) next.phone = "Use 6 to 20 digits, for example 98765 43210";
    if (plan && amountMinor === null) next.amount = "Enter the amount in rupees, or 0 if nothing is owed";
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      const id = await addDeskMember(
        access.orgId,
        { firstName, lastName, phone, email, start, plan: plan ? { plan, amountMinor: amountMinor ?? 0, method } : null },
        progress,
      );
      haptic.success();
      toast(`${firstName.trim()} added${plan && amountMinor ? `, ${formatMoney(amountMinor)} ${method ? "paid" : "due"}` : ""}`);
      router.replace(`/member/${id}`);
    } catch (e) {
      haptic.warning();
      const message = e instanceof Error ? e.message : "Could not add the member";
      setSavedId(progress.memberId);
      if (!progress.memberId && /phone/i.test(message)) setErrors({ phone: message });
      toast(message, "warning");
    } finally {
      setBusy(false);
    }
  }

  const customDay = start !== today && !(plan && start === tomorrow);
  const outcome = plan && amountMinor ? `, ${formatMoney(amountMinor)} ${method ? "paid" : "due"}` : "";

  return (
    <Screen edges={["top", "bottom"]}>
      <BackButton />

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
          editable={!locked}
        />
        <Field
          label="Last name (optional)"
          value={lastName}
          onChangeText={setLastName}
          autoCapitalize="words"
          editable={!locked}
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
          editable={!locked}
          style={{ marginTop: space.sm }}
        />
        <Field
          label="Email (optional)"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!locked}
          style={{ marginTop: space.sm }}
        />
      </Card>

      <Card>
        <T variant="smallStrong" tone="muted">
          Plan
        </T>
        {plansState.loading && !plansState.data ? (
          <Skeleton height={48} style={{ marginTop: space.sm }} />
        ) : (
          <Row gap={space.sm} style={{ flexWrap: "wrap", alignItems: "stretch", marginTop: space.sm }}>
            {plans.map((p) => (
              <ChoiceChip
                key={p.id}
                label={p.name}
                note={`${formatMoney(p.price_minor)}, ${p.duration_days} days`}
                on={planId === p.id}
                disabled={locked}
                onPress={() => choosePlan(p.id)}
              />
            ))}
            <ChoiceChip label="No plan yet" on={planId === null} disabled={locked} onPress={() => choosePlan(null)} />
          </Row>
        )}
        {plansState.error && !plansState.data ? (
          <View style={{ marginTop: space.sm, gap: space.sm }}>
            <T variant="small" tone="danger">
              Plans did not load. {plansState.error}
            </T>
            <Button label="Try again" variant="secondary" compact onPress={() => void plansState.refresh()} style={{ alignSelf: "flex-start" }} />
          </View>
        ) : null}

        <T variant="smallStrong" tone="muted" style={{ marginTop: space.lg }}>
          {plan ? "Starts" : "Joined"}
        </T>
        <Row gap={space.sm} style={{ flexWrap: "wrap", marginTop: space.sm }}>
          <ChoiceChip label="Today" on={start === today} disabled={locked} onPress={() => chooseStart(today)} />
          {plan ? <ChoiceChip label="Tomorrow" on={start === tomorrow} disabled={locked} onPress={() => chooseStart(tomorrow)} /> : null}
          <ChoiceChip label={customDay ? fullDate(start) : "Pick a day"} on={customDay} disabled={locked} onPress={() => setPicking((v) => !v)} />
        </Row>
        {picking && !locked ? (
          <View style={{ marginTop: space.sm }}>
            <DayPicker value={start} onChange={chooseStart} max={plan ? undefined : today} />
          </View>
        ) : null}
        {plan ? (
          <T variant="small" tone="muted" style={{ marginTop: space.sm }}>
            Ends {fullDate(addDaysKey(start, plan.duration_days))}
          </T>
        ) : null}
      </Card>

      {plan ? (
        <Card>
          <Field
            label="Amount (rupees)"
            value={amount}
            onChangeText={(t) => {
              setAmount(t);
              if (errors.amount) setErrors({ ...errors, amount: undefined });
            }}
            error={errors.amount}
            keyboardType="decimal-pad"
            editable={!locked}
          />
          {free ? null : (
            <>
              <T variant="smallStrong" tone="muted" style={{ marginTop: space.lg }}>
                Payment
              </T>
              <Row gap={space.sm} style={{ flexWrap: "wrap", marginTop: space.sm }}>
                <ChoiceChip label="Not paid yet" on={method === null} disabled={locked} onPress={() => setMethod(null)} />
                {METHODS.map((m) => (
                  <ChoiceChip
                    key={m.id}
                    label={m.label}
                    a11yLabel={`Paid by ${m.label}`}
                    on={method === m.id}
                    disabled={locked}
                    onPress={() => setMethod(m.id)}
                  />
                ))}
              </Row>
            </>
          )}
        </Card>
      ) : null}

      {savedId ? (
        <Card>
          <T variant="bodyStrong">{firstName.trim()} is saved, but the plan or payment is not</T>
          <T variant="small" tone="muted">
            Try again to finish. Nothing will be saved twice.
          </T>
          <Button label={`Finish adding${outcome}`} loading={busy} disabled={busy} onPress={() => void submit()} style={{ marginTop: space.md }} />
          <Button
            label="Open member instead"
            variant="secondary"
            disabled={busy}
            onPress={() => router.replace(`/member/${savedId}`)}
            style={{ marginTop: space.sm }}
          />
        </Card>
      ) : (
        <Button label={`Add member${outcome}`} loading={busy} disabled={busy} onPress={() => void submit()} />
      )}
    </Screen>
  );
}
