import React, { useState } from "react";
import { Linking, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useAuth } from "../../src/lib/auth";
import { useAsync } from "../../src/lib/useAsync";
import { canSee, useStaffAccess } from "../../src/lib/staff";
import {
  listDeskMembers,
  listPlans,
  METHODS,
  recordDeskPayment,
  renewalEnd,
  renewDeskMembership,
  requestId,
  settleDeskPayment,
  daysUntil,
  toPaise,
  whatsappUrl,
  type PaymentMethod,
} from "../../src/lib/desk";
import { formatMoney } from "../../src/lib/format";
import { haptic } from "../../src/lib/feedback";
import { toast } from "../../src/components/effects";
import { BackButton, Button, Card, Chip, ChoiceChip, EmptyState, Field, Row, Screen, Skeleton, T } from "../../src/components/ui";
import { space } from "../../src/lib/theme";

// A renewal can land next year, so the year is always shown here.
const fullDate = (key: string) =>
  new Date(`${key}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** One member, for the desk: status, contact, renew, and take a payment. */
export default function MemberScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const access = useStaffAccess(session?.user.id);
  const see = access ? canSee(access.role) : null;

  const state = useAsync(
    async () => {
      if (!access) return null;
      const [members, plans] = await Promise.all([listDeskMembers(access.orgId), listPlans(access.orgId)]);
      return { members, plans };
    },
    [access?.orgId],
    undefined,
    { refetchOnFocus: true },
  );

  const [planId, setPlanId] = useState<string | null>(null);
  const [amount, setAmount] = useState<string | null>(null);
  const [rid, setRid] = useState(() => requestId());
  const [renewing, setRenewing] = useState(false);

  const [method, setMethod] = useState<PaymentMethod>("upi");
  const [payAmount, setPayAmount] = useState("");
  const [payError, setPayError] = useState<string | null>(null);
  const [rid2, setRid2] = useState(() => requestId());
  const [paying, setPaying] = useState(false);

  const member = state.data?.members.find((m) => m.id === id) ?? null;
  const plans = state.data?.plans ?? [];

  const back = <BackButton />;

  if (!access || !see) {
    return (
      <Screen edges={["top", "bottom"]}>
        {back}
        <EmptyState icon="business-outline" title="Staff only" body="This screen is for the gym's staff." />
      </Screen>
    );
  }

  if (state.loading && !state.data) {
    return (
      <Screen edges={["top", "bottom"]}>
        {back}
        <Skeleton height={180} />
      </Screen>
    );
  }

  if (state.error && !state.data) {
    return (
      <Screen edges={["top", "bottom"]}>
        {back}
        <EmptyState
          compact
          icon="cloud-offline-outline"
          title="Could not load member"
          body={state.error}
          action="Try again"
          onAction={() => void state.refresh()}
        />
      </Screen>
    );
  }

  if (!member) {
    return (
      <Screen edges={["top", "bottom"]}>
        {back}
        <EmptyState
          icon="person-outline"
          title="Member not found"
          body="This member may have been removed from the desk list."
        />
      </Screen>
    );
  }

  const phone = member.phone;
  const daysLeft = member.endDate ? daysUntil(member.endDate) : null;
  const owes = member.pending.length > 0;

  // Same plan again by default: by id, else by name (older rows have no plan id).
  const plan =
    plans.find((p) => p.id === planId) ??
    plans.find((p) => p.id === member.planId) ??
    plans.find((p) => p.name === member.planName) ??
    plans[0] ??
    null;
  const amountText = amount ?? (plan ? String(plan.price_minor / 100) : "");
  const newEnd = plan ? renewalEnd(member.endDate, plan.duration_days) : null;

  // Aliases so the write handlers keep their narrowed types (a hoisted function
  // does not inherit the null checks above).
  const orgId = access.orgId;
  const m = member;

  async function renew() {
    if (!plan || !m.membershipId || renewing) return;
    // "0" is a free renewal; anything else unreadable must not become ₹0 silently.
    const typed = amountText.trim();
    const renewMinor = typed === "" || /^0+(\.0+)?$/.test(typed) ? 0 : toPaise(typed);
    if (renewMinor === null) {
      toast("Enter the amount in rupees, or 0", "warning");
      return;
    }
    setRenewing(true);
    try {
      await renewDeskMembership(orgId, {
        membershipId: m.membershipId,
        newEndDate: renewalEnd(m.endDate, plan.duration_days),
        amountMinor: renewMinor,
        requestId: rid,
      });
      setRid(requestId());
      setAmount(null);
      haptic.success();
      toast("Membership renewed");
      void state.refresh();
    } catch (e) {
      haptic.warning();
      toast(e instanceof Error ? e.message : "Could not renew the membership", "warning");
    } finally {
      setRenewing(false);
    }
  }

  async function markReceived() {
    if (!m.pending.length || paying) return;
    setPaying(true);
    try {
      await settleDeskPayment(m.pending[0].id, method);
      haptic.success();
      toast("Payment received");
      void state.refresh();
    } catch (e) {
      haptic.warning();
      toast(e instanceof Error ? e.message : "Could not mark the payment", "warning");
    } finally {
      setPaying(false);
    }
  }

  async function recordPayment() {
    if (paying) return;
    const minor = toPaise(payAmount);
    if (minor === null) {
      setPayError("Enter an amount in rupees");
      return;
    }
    setPayError(null);
    setPaying(true);
    try {
      await recordDeskPayment(orgId, {
        memberId: m.id,
        membershipId: m.membershipId,
        amountMinor: minor,
        method,
        requestId: rid2,
      });
      setRid2(requestId());
      setPayAmount("");
      haptic.success();
      toast("Payment recorded");
      void state.refresh();
    } catch (e) {
      haptic.warning();
      toast(e instanceof Error ? e.message : "Could not record the payment", "warning");
    } finally {
      setPaying(false);
    }
  }

  const methodRow = (
    <Row gap={space.sm} style={{ flexWrap: "wrap", marginTop: space.sm }}>
      {METHODS.map((m) => (
        <ChoiceChip
          key={m.id}
          label={m.label}
          on={method === m.id}
          onPress={() => {
            if (!paying) setMethod(m.id);
          }}
        />
      ))}
    </Row>
  );

  const renewCard = see.desk && member.membershipId ? (
    <Card>
      <T variant="bodyStrong">Renew</T>
      {plan ? (
        <>
          <Row gap={space.sm} style={{ flexWrap: "wrap", marginTop: space.sm }}>
            {plans.map((p) => (
              <ChoiceChip
                key={p.id}
                label={p.name}
                on={plan.id === p.id}
                onPress={() => {
                  if (renewing) return;
                  setPlanId(p.id);
                  setAmount(String(p.price_minor / 100));
                }}
              />
            ))}
          </Row>
          <Field
            label="Plan price (rupees)"
            value={amountText}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            editable={!renewing}
            style={{ marginTop: space.sm }}
          />
          <Button
            label={newEnd ? `Renew till ${fullDate(newEnd)}` : "Renew"}
            loading={renewing}
            disabled={renewing}
            variant={owes ? "secondary" : "primary"}
            onPress={() => void renew()}
            style={{ marginTop: space.md }}
          />
          <T variant="small" tone="faint" style={{ marginTop: space.sm }}>
            This does not take the money. Record the payment on this screen when they pay.
          </T>
        </>
      ) : (
        <T variant="small" tone="muted" style={{ marginTop: space.sm }}>
          No active plans yet. Add one under More, then Plans.
        </T>
      )}
    </Card>
  ) : null;

  const paymentCard = see.money ? (
    <Card>
      {member.pending.length ? (
        <>
          <T variant="caption" tone="warning">
            Due now
          </T>
          <T variant="h1">{formatMoney(member.dueMinor)}</T>
          {member.pending.length > 1 ? (
            <T variant="small" tone="muted">
              {member.pending.length} separate dues. This collects the first, {formatMoney(member.pending[0].amountMinor)}.
            </T>
          ) : null}
          {methodRow}
          <Button
            label={`Mark ${formatMoney(member.pending[0].amountMinor)} received`}
            loading={paying}
            disabled={paying}
            onPress={() => void markReceived()}
            style={{ marginTop: space.md }}
          />
        </>
      ) : (
        <>
          <T variant="bodyStrong">Record a payment</T>
          <Field
            label="Amount (rupees)"
            value={payAmount}
            onChangeText={(t) => {
              setPayAmount(t);
              if (payError) setPayError(null);
            }}
            keyboardType="decimal-pad"
            error={payError}
            editable={!paying}
            style={{ marginTop: space.sm }}
          />
          {methodRow}
          <Button
            label="Record payment"
            loading={paying}
            disabled={paying}
            onPress={() => void recordPayment()}
            style={{ marginTop: space.md }}
          />
        </>
      )}
    </Card>
  ) : null;

  return (
    <Screen edges={["top", "bottom"]}>
      {back}

      <View style={{ gap: 2 }}>
        <T variant="h1">{member.name}</T>
        <T variant="small" tone="muted">
          {member.code}
        </T>
      </View>

      <Card>
        <Row gap={space.md} style={{ alignItems: "flex-start" }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T variant="bodyStrong">{member.planName ?? "No plan"}</T>
            {member.endDate && daysLeft !== null ? (
              <T variant="small" tone="muted">
                {daysLeft < 0 ? "Ended" : "Ends"} {fullDate(member.endDate)}
              </T>
            ) : null}
          </View>
          {daysLeft === null ? null : daysLeft < 0 ? (
            <Chip label="Expired" tone="danger" />
          ) : daysLeft <= 7 ? (
            <Chip label={daysLeft === 0 ? "Ends today" : daysLeft === 1 ? "1 day left" : `${daysLeft} days left`} tone="warning" />
          ) : null}
        </Row>
        {/* Whoever can take the money sees this amount on the payment card instead. */}
        {owes && !see.money ? (
          <T variant="smallStrong" tone="warning">
            {formatMoney(member.dueMinor)} due
          </T>
        ) : null}
      </Card>

      {phone ? (
        <Row gap={space.md}>
          <Button
            label="Call"
            icon="call-outline"
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => void Linking.openURL(`tel:${phone}`)}
          />
          <Button
            label="WhatsApp"
            icon="logo-whatsapp"
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => void Linking.openURL(whatsappUrl(phone))}
          />
        </Row>
      ) : null}

      {/* Money owed comes first; otherwise the renewal does. */}
      {owes ? paymentCard : renewCard}
      {owes ? renewCard : paymentCard}
    </Screen>
  );
}
