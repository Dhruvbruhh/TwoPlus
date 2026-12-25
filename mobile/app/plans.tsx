import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "../src/lib/auth";
import { useAsync } from "../src/lib/useAsync";
import { useStaffAccess } from "../src/lib/staff";
import { createPlan, listAllPlans, setPlanActive, type OwnerPlan } from "../src/lib/owner-desk";
import { toPaise } from "../src/lib/desk";
import { formatMoney } from "../src/lib/format";
import { haptic } from "../src/lib/feedback";
import { toast } from "../src/components/effects";
import { Button, Card, EmptyState, Field, Row, Screen, Skeleton, T } from "../src/components/ui";
import { color, space, themed } from "../src/lib/theme";

type FormErrors = { name?: string; days?: string; price?: string };

/** Membership plans: active and archived, archive or restore, add a new one. */
export default function PlansScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const access = useStaffAccess(session?.user.id);
  const allowed = access ? access.role === "owner" || access.role === "manager" : false;

  const state = useAsync(
    async () => {
      if (!access || !(access.role === "owner" || access.role === "manager")) return [];
      return listAllPlans(access.orgId);
    },
    [access?.orgId, access?.role],
    undefined,
    { refetchOnFocus: true },
  );

  const [name, setName] = useState("");
  const [days, setDays] = useState("");
  const [price, setPrice] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);
  const [toggling, setToggling] = useState<string | null>(null);

  async function toggle(p: OwnerPlan) {
    if (!access || toggling) return;
    setToggling(p.id);
    try {
      await setPlanActive(p.id, !p.is_active);
      haptic.success();
      toast(p.is_active ? "Plan archived" : "Plan restored");
      void state.refresh();
    } catch (e) {
      haptic.warning();
      toast(e instanceof Error ? e.message : "Could not update the plan", "warning");
    } finally {
      setToggling(null);
    }
  }

  async function add() {
    if (!access || busy) return;
    const next: FormErrors = {};
    const trimmed = name.trim();
    if (!trimmed) next.name = "Name is required";
    const dayText = days.trim();
    const dayCount = Number(dayText);
    if (!/^\d+$/.test(dayText) || dayCount < 1 || dayCount > 3650) next.days = "Enter whole days from 1 to 3650";
    const priceMinor = toPaise(price);
    if (priceMinor === null) next.price = "Enter the price in rupees";
    setErrors(next);
    if (Object.keys(next).length || priceMinor === null) return;

    setBusy(true);
    try {
      await createPlan(access.orgId, { name: trimmed, durationDays: dayCount, priceMinor });
      setName("");
      setDays("");
      setPrice("");
      setErrors({});
      haptic.success();
      toast(`${trimmed} added`);
      void state.refresh();
    } catch (e) {
      haptic.warning();
      toast(e instanceof Error ? e.message : "Could not create the plan", "warning");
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

  if (!access || !allowed) {
    return (
      <Screen edges={["top", "bottom"]}>
        {back}
        <EmptyState
          icon="pricetag-outline"
          title="Only the owner or a manager can change plans"
          body="Ask the owner if you need to change membership plans."
        />
      </Screen>
    );
  }

  const plans = [...(state.data ?? [])].sort((a, b) => Number(b.is_active) - Number(a.is_active));

  return (
    <Screen edges={["top", "bottom"]} refreshing={state.refreshing} onRefresh={() => void state.refresh()}>
      {back}
      <T variant="h1">Plans</T>

      {state.loading && !state.data ? (
        <Skeleton height={160} />
      ) : state.error && !state.data ? (
        <EmptyState
          compact
          icon="cloud-offline-outline"
          title="Could not load plans"
          body={state.error}
          action="Try again"
          onAction={() => void state.refresh()}
        />
      ) : plans.length ? (
        <Card style={{ padding: 0, gap: 0 }}>
          {plans.map((p, i) => (
            <Row key={p.id} gap={space.md} style={[s.row, i > 0 ? s.rowLine : null]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T variant="bodyStrong" tone={p.is_active ? "text" : "muted"} numberOfLines={1}>
                  {p.name}
                </T>
                <T variant="small" tone="muted" numberOfLines={1}>
                  {p.duration_days} days · {formatMoney(p.price_minor)}
                </T>
              </View>
              <Button
                label={p.is_active ? "Archive" : "Restore"}
                variant="ghost"
                compact
                loading={toggling === p.id}
                disabled={!!toggling}
                onPress={() => void toggle(p)}
              />
            </Row>
          ))}
        </Card>
      ) : (
        <EmptyState
          compact
          icon="pricetag-outline"
          title="No plans yet"
          body="Add a plan below so the desk can sell it."
        />
      )}

      <T variant="small" tone="faint">
        Archived plans stay on members who already have them.
      </T>

      <Card>
        <T variant="bodyStrong">New plan</T>
        <Field
          label="Name"
          value={name}
          onChangeText={(t) => {
            setName(t);
            if (errors.name) setErrors({ ...errors, name: undefined });
          }}
          error={errors.name}
          editable={!busy}
          style={{ marginTop: space.sm }}
        />
        <Field
          label="Days"
          value={days}
          onChangeText={(t) => {
            setDays(t);
            if (errors.days) setErrors({ ...errors, days: undefined });
          }}
          error={errors.days}
          keyboardType="number-pad"
          editable={!busy}
          style={{ marginTop: space.sm }}
        />
        <Field
          label="Price (rupees)"
          value={price}
          onChangeText={(t) => {
            setPrice(t);
            if (errors.price) setErrors({ ...errors, price: undefined });
          }}
          error={errors.price}
          keyboardType="decimal-pad"
          editable={!busy}
          style={{ marginTop: space.sm }}
        />
        <Button
          label="Add plan"
          loading={busy}
          disabled={busy}
          onPress={() => void add()}
          style={{ marginTop: space.md }}
        />
      </Card>
    </Screen>
  );
}

const s = themed(() =>
  StyleSheet.create({
    row: {
      paddingHorizontal: space.lg,
      paddingVertical: space.md,
    },
    rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
  }),
);
