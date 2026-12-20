import React, { useState } from "react";
import { router } from "expo-router";
import { Button, Card, Field, Screen, T } from "../src/components/ui";
import { createGym } from "../src/lib/staff";
import { haptic } from "../src/lib/feedback";
import { toast } from "../src/components/effects";
import { space } from "../src/lib/theme";

/**
 * A new owner sets up their gym from the phone: the same single call as the
 * web onboarding. The account becomes the gym's owner and lands on the Gym tab.
 */
export default function SetupGym() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (busy) return;
    if (name.trim().length < 2) {
      setError("Enter the gym's name");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await createGym({ name, phone, city });
      haptic.success();
      toast(`${name.trim()} is set up`);
      router.replace("/gym");
    } catch (e) {
      haptic.warning();
      toast(e instanceof Error ? e.message : "Could not set up the gym", "warning");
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
      <T variant="h1">Set up your gym</T>
      <T variant="small" tone="muted">
        You become the owner. Add plans, members and staff from the app once it is set up.
      </T>
      <Card>
        <Field label="Gym name" value={name} onChangeText={setName} error={error ?? undefined} editable={!busy} />
        <Field
          label="Gym phone (optional)"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          editable={!busy}
          style={{ marginTop: space.sm }}
        />
        <Field label="City (optional)" value={city} onChangeText={setCity} editable={!busy} style={{ marginTop: space.sm }} />
      </Card>
      <Button label="Set up the gym" icon="business-outline" loading={busy} disabled={busy} onPress={() => void save()} />
    </Screen>
  );
}
