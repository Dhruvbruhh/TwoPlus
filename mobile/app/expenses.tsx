import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "../src/lib/auth";
import { useAsync } from "../src/lib/useAsync";
import { canSee, useStaffAccess } from "../src/lib/staff";
import { EXPENSE_CATEGORIES, createExpense, listMonthExpenses } from "../src/lib/owner-desk";
import { toPaise } from "../src/lib/desk";
import { formatMoney, shortDate } from "../src/lib/format";
import { haptic } from "../src/lib/feedback";
import { toast } from "../src/components/effects";
import { Button, Card, Chip, EmptyState, Field, Row, Screen, Skeleton, T } from "../src/components/ui";
import { color, space, themed } from "../src/lib/theme";

/** This month's expenses, and a form to record one for today. */
export default function ExpensesScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const access = useStaffAccess(session?.user.id);
  const see = access ? canSee(access.role) : null;

  const state = useAsync(
    async () => {
      if (!access || !canSee(access.role).money) return [];
      return listMonthExpenses(access.orgId);
    },
    [access?.orgId, access?.role],
    undefined,
    { refetchOnFocus: true },
  );

  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [amountError, setAmountError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!access || busy) return;
    const amountMinor = toPaise(amount);
    if (amountMinor === null) {
      setAmountError("Enter the amount in rupees");
      return;
    }
    setAmountError(null);
    setBusy(true);
    try {
      await createExpense(access.orgId, { category, amountMinor, description: note });
      setAmount("");
      setNote("");
      haptic.success();
      toast("Expense saved");
      void state.refresh();
    } catch (e) {
      haptic.warning();
      toast(e instanceof Error ? e.message : "Could not save the expense", "warning");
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
          icon="receipt-outline"
          title="Expenses are for the owner, manager and finance"
          body="Ask the owner to change your role if you need to record spending."
        />
      </Screen>
    );
  }

  const expenses = state.data ?? [];
  const totalMinor = expenses.reduce((sum, e) => sum + e.amount_minor, 0);
  const monthLabel = new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" });

  return (
    <Screen edges={["top", "bottom"]} refreshing={state.refreshing} onRefresh={() => void state.refresh()}>
      {back}

      <View style={{ gap: 2 }}>
        <T variant="h1">Expenses</T>
        <T variant="caption" tone="faint">
          {monthLabel}
        </T>
      </View>

      {state.loading && !state.data ? (
        <Skeleton height={160} />
      ) : state.error && !state.data ? (
        <EmptyState
          compact
          icon="cloud-offline-outline"
          title="Could not load expenses"
          body={state.error}
          action="Try again"
          onAction={() => void state.refresh()}
        />
      ) : (
        <>
          <Row style={{ justifyContent: "space-between" }} gap={space.md}>
            <T variant="h3">Total this month</T>
            <T variant="h3">{formatMoney(totalMinor)}</T>
          </Row>

          {expenses.length ? (
            <Card style={{ padding: 0, gap: 0 }}>
              {expenses.map((e, i) => (
                <Row key={e.id} gap={space.md} style={[s.row, i > 0 ? s.rowLine : null]}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T variant="bodyStrong" numberOfLines={1}>
                      {e.category}
                    </T>
                    <T variant="small" tone="muted" numberOfLines={2}>
                      {`${shortDate(e.expense_date)}${e.description ? ` · ${e.description}` : ""}`}
                    </T>
                  </View>
                  <T variant="bodyStrong" align="right" style={{ fontVariant: ["tabular-nums"] }}>
                    {formatMoney(e.amount_minor)}
                  </T>
                </Row>
              ))}
            </Card>
          ) : (
            <EmptyState
              compact
              icon="receipt-outline"
              title="No expenses this month"
              body="Spending recorded this month shows here."
            />
          )}
        </>
      )}

      <Card>
        <T variant="bodyStrong">Add expense</T>
        <T variant="smallStrong" tone="muted" style={{ marginTop: space.sm }}>
          Category
        </T>
        <Row gap={space.sm} style={{ flexWrap: "wrap", marginTop: space.sm }}>
          {EXPENSE_CATEGORIES.map((c) => (
            <ChoiceChip
              key={c}
              label={c}
              on={category === c}
              disabled={busy}
              onPress={() => {
                if (!busy) setCategory(c);
              }}
            />
          ))}
        </Row>
        <Field
          label="Amount (rupees)"
          value={amount}
          onChangeText={(t) => {
            setAmount(t);
            if (amountError) setAmountError(null);
          }}
          keyboardType="decimal-pad"
          error={amountError}
          editable={!busy}
          style={{ marginTop: space.md }}
        />
        <Field
          label="Note (optional)"
          value={note}
          onChangeText={setNote}
          editable={!busy}
          style={{ marginTop: space.sm }}
        />
        <T variant="small" tone="muted" style={{ marginTop: space.sm }}>
          Saved for today.
        </T>
        <Button
          label="Save expense"
          loading={busy}
          disabled={busy}
          onPress={() => void save()}
          style={{ marginTop: space.md }}
        />
      </Card>
    </Screen>
  );
}

function ChoiceChip({
  label,
  on,
  onPress,
  disabled,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on, disabled: !!disabled }}
      hitSlop={6}
      style={({ pressed }) => (disabled ? { opacity: 0.5 } : pressed ? { opacity: 0.7 } : null)}
    >
      <Chip label={label} tone={on ? "accent" : "surface"} />
    </Pressable>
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
