import React, { useState } from "react";
import { Platform, Pressable, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import { useAuth } from "../src/lib/auth";
import { parseWorkoutCsv, type ParsedCsv } from "../src/lib/import-csv";
import { importWorkouts, type ImportResult } from "../src/lib/data";
import { haptic } from "../src/lib/feedback";
import { Backdrop, Button, Card, Chip, Row, Stat, T } from "../src/components/ui";
import { color, HIT, space } from "../src/lib/theme";

async function readFile(asset: DocumentPicker.DocumentPickerAsset): Promise<string> {
  if (Platform.OS === "web") {
    if (asset.file) return asset.file.text();
    return (await fetch(asset.uri)).text();
  }
  return FileSystem.readAsStringAsync(asset.uri);
}

/** Import workout history from a Strong, Hevy or FitNotes CSV export. */
export default function ImportScreen() {
  const { member } = useAuth();
  const router = useRouter();
  const [parsed, setParsed] = useState<ParsedCsv | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const dates = parsed ? new Set(parsed.sets.map((s) => s.date)).size : 0;

  async function choose() {
    setError(null);
    setResult(null);
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ["text/csv", "text/comma-separated-values", "application/vnd.ms-excel", "text/plain", "*/*"],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const text = await readFile(res.assets[0]);
      setParsed(parseWorkoutCsv(text));
    } catch (e) {
      setParsed(null);
      setError(e instanceof Error ? e.message : "Could not read that file.");
    }
  }

  async function run() {
    if (!parsed || !member) return;
    setBusy(true);
    setError(null);
    try {
      const r = await importWorkouts({
        memberId: member.id,
        organizationId: member.organization_id,
        format: parsed.format,
        sets: parsed.sets,
      });
      haptic.success();
      setResult(r);
      setParsed(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed. Nothing may have been saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.canvas }} edges={["top", "bottom"]}>
      <Backdrop />
      <View style={{ paddingHorizontal: space.xl, paddingTop: space.xl }}>
        <Row style={{ justifyContent: "space-between" }}>
          <T variant="h1">Import workouts</T>
          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close import"
            style={{ width: HIT, height: HIT, alignItems: "flex-end", justifyContent: "center" }}
          >
            <Ionicons name="close" size={24} color={color.textMuted} />
          </Pressable>
        </Row>
        <T variant="small" tone="muted" style={{ marginTop: 2 }}>
          From a Strong, Hevy or FitNotes CSV export.
        </T>
      </View>

      <ScrollView contentContainerStyle={{ padding: space.xl, paddingBottom: space.huge, gap: space.md }}>
        {result ? (
          <Card>
            <T variant="h2">Imported</T>
            <Row gap={space.lg} style={{ marginTop: space.md }}>
              <Stat label="Sessions" value={String(result.sessionsWritten)} />
              <Stat label="Sets" value={String(result.setsImported)} tone="accent" />
            </Row>
            {result.datesSkipped > 0 ? (
              <T variant="small" tone="muted" style={{ marginTop: space.md }}>
                {result.datesSkipped} date{result.datesSkipped === 1 ? "" : "s"} skipped: you already had a workout logged on {result.datesSkipped === 1 ? "that day" : "those days"}.
              </T>
            ) : null}
            <Button label="Done" icon="checkmark" onPress={() => router.back()} style={{ marginTop: space.lg }} />
            <T variant="caption" tone="faint" align="center" style={{ marginTop: space.sm }}>
              Pull down on Train to see the imported history.
            </T>
          </Card>
        ) : parsed ? (
          <Card>
            <Row style={{ justifyContent: "space-between" }}>
              <T variant="h2">Ready to import</T>
              <Chip label={parsed.format} tone="accent" />
            </Row>
            <Row gap={space.lg} style={{ marginTop: space.md }}>
              <Stat label="Sessions" value={String(dates)} />
              <Stat label="Sets" value={String(parsed.sets.length)} tone="accent" />
            </Row>
            {parsed.skipped > 0 ? (
              <T variant="small" tone="muted" style={{ marginTop: space.md }}>
                {parsed.skipped} row{parsed.skipped === 1 ? "" : "s"} in the file had no usable set and were ignored.
              </T>
            ) : null}
            <Button label={`Import ${dates} session${dates === 1 ? "" : "s"}`} icon="cloud-upload-outline" loading={busy} onPress={() => void run()} style={{ marginTop: space.lg }} />
            <Button label="Choose a different file" variant="secondary" compact disabled={busy} onPress={() => void choose()} style={{ marginTop: space.sm }} />
          </Card>
        ) : (
          <Card>
            <T variant="body">
              Export your history from Strong, Hevy or FitNotes as a CSV, then pick the file here. Your sets are added as past sessions on your account.
            </T>
            <T variant="small" tone="muted" style={{ marginTop: space.md }}>
              A day you already logged in TwoPlus is left as it is. Importing the same file twice does not duplicate anything.
            </T>
            <Button label="Choose CSV file" icon="document-outline" onPress={() => void choose()} style={{ marginTop: space.lg }} />
          </Card>
        )}

        {error ? (
          <View accessibilityLiveRegion="polite">
            <T variant="small" tone="danger">
              {error}
            </T>
            {!parsed ? (
              <Button
                label="Try again"
                variant="secondary"
                compact
                onPress={() => void choose()}
                style={{ marginTop: space.md }}
              />
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
