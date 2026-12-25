import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "../src/lib/auth";
import { useAsync } from "../src/lib/useAsync";
import { canSee, useStaffAccess } from "../src/lib/staff";
import { closeDay, getDayClose } from "../src/lib/owner-desk";
import { toPaise } from "../src/lib/desk";
import { formatMoney } from "../src/lib/format";
import { haptic } from "../src/lib/feedback";
import { toast } from "../src/components/effects";
import { Button, Card, EmptyState, Field, Row, Screen, Skeleton, T } from "../src/components/ui";
import { space } from "../src/lib/theme";

/** Count the drawer against today's totals, then lock the day once. */
export default function CloseDayScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const access = useStaffAccess(session?.user.id);
  const see = access ? canSee(access.role) : null;

  const state = useAsync(
    async () => {
      if (!access || !canSee(access.role).money) return null;
      return getDayClose(access.orgId);
    },
    [access?.orgId, access?.role],
    undefined,
    { refetchOnFocus: true },
  );

  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [countedError, setCountedError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const summary = state.data;
    if (!access || busy || !summary) return;
    const minor = parseCash(counted);
    if (minor === null) {
      setCountedError("Enter the cash in the drawer in rupees");
      return;
    }
    setCountedError(null);
    setBusy(true);
    try {
      await closeDay(access.orgId, summary.business_date, minor, note);
      setCounted("");
      setNote("");
      haptic.success();
      toast("Day closed");
      void state.refresh();
    } catch (e) {
      haptic.warning();
      toast(e instanceof Error ? e.message : "Could not close the day", "warning");
    } finally {
      setBusy(false);
    }
  }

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
          icon="lock-closed-outline"
          title="Closing the day is for the owner, manager and finance"
          body="Ask the owner to change your role if you need to close the day."
        />
      </Screen>
    );
  }

  const summary = state.data;
  const close = summary?.close ?? null;
  const countedMinor = parseCash(counted);
  const difference = summary && countedMinor !== null ? countedMinor - summary.live.cash_minor : null;

  return (
    <Screen edges={["top", "bottom"]} refreshing={state.refreshing} onRefresh={() => void state.refresh()}>
      {back}
      <T variant="h1">Close the day</T>

      {state.loading && !summary ? (
        <Skeleton height={240} />
      ) : state.error && !summary ? (
        <EmptyState
          compact
          icon="cloud-offline-outline"
          title="Could not load the day's totals"
          body={state.error}
          action="Try again"
          onAction={() => void state.refresh()}
        />
      ) : summary ? (
        close ? (
          <Card>
            <T variant="bodyStrong">Closed at {closedTime(close.closed_at)}</T>
            <Row style={{ justifyContent: "space-between", marginTop: space.md }} gap={space.md}>
              <T variant="small" tone="muted">
                Counted cash
              </T>
              <T variant="bodyStrong">{formatMoney(close.counted_cash_minor)}</T>
            </Row>
            <Row style={{ justifyContent: "space-between", marginTop: space.sm }} gap={space.md}>
              <T variant="small" tone="muted">
                Cash variance
              </T>
              <T variant="bodyStrong" tone={close.cash_variance_minor === 0 ? "text" : "warning"}>
                {varianceText(close.cash_variance_minor)}
              </T>
            </Row>
            {close.note ? (
              <T variant="small" tone="muted" style={{ marginTop: space.md }}>
                {close.note}
              </T>
            ) : null}
          </Card>
        ) : (
          <>
            <Card>
              <T variant="bodyStrong">Today's totals</T>
              <View style={{ gap: space.sm, marginTop: space.sm }}>
                <TotalRow label="Cash" value={formatMoney(summary.live.cash_minor)} />
                <TotalRow label="UPI" value={formatMoney(summary.live.upi_minor)} />
                <TotalRow label="Card" value={formatMoney(summary.live.card_minor)} />
                <TotalRow label="Bank" value={formatMoney(summary.live.bank_minor)} />
                <TotalRow label="Other" value={formatMoney(summary.live.other_minor)} />
                <TotalRow label="Pending (not collected)" value={formatMoney(summary.live.pending_minor)} />
                <TotalRow label="Expenses today" value={formatMoney(summary.live.expenses_minor)} />
                <TotalRow label="Payments count" value={String(summary.live.payment_count)} />
              </View>
            </Card>

            <Card>
              <Field
                label="Cash in the drawer (rupees)"
                value={counted}
                onChangeText={(t) => {
                  setCounted(t);
                  if (countedError) setCountedError(null);
                }}
                keyboardType="decimal-pad"
                error={countedError}
                editable={!busy}
              />
              {difference !== null ? (
                <T variant="small" tone={difference === 0 ? "muted" : "warning"} style={{ marginTop: space.sm }}>
                  Difference: {varianceText(difference)}
                </T>
              ) : null}
              <Field
                label="Note (optional)"
                value={note}
                onChangeText={setNote}
                editable={!busy}
                style={{ marginTop: space.sm }}
              />
              <Button
                label="Close the day"
                loading={busy}
                disabled={busy}
                onPress={() => void submit()}
                style={{ marginTop: space.md }}
              />
              <T variant="small" tone="faint" style={{ marginTop: space.sm }}>
                Closing saves today's totals once. Payments recorded later still count, but this close will not change.
              </T>
            </Card>
          </>
        )
      ) : null}
    </Screen>
  );
}

function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <Row style={{ justifyContent: "space-between" }} gap={space.md}>
      <T variant="small" tone="muted" style={{ flexShrink: 1 }}>
        {label}
      </T>
      <T variant="bodyStrong">{value}</T>
    </Row>
  );
}

/** Rupees typed into the drawer count; "0" is a real count, unlike toPaise which rejects zero. */
function parseCash(text: string) {
  const clean = text.trim().replace(/[₹,\s]/g, "");
  if (/^0+(\.0+)?$/.test(clean)) return 0;
  return toPaise(text);
}

function varianceText(minor: number) {
  if (minor === 0) return "Matches";
  return `${minor < 0 ? "Short " : "Over "}${formatMoney(Math.abs(minor))}`;
}

function closedTime(at: string) {
  return new Date(at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}
