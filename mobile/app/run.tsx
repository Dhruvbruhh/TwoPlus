import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, BackHandler, Linking, Pressable, Share, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Location from "expo-location";
import { useAuth } from "../src/lib/auth";
import { saveRun } from "../src/lib/data";
import { formatClock, formatPaceShort, runNote, totalKm, type Point } from "../src/lib/run";
import { Backdrop, Button, Row, T } from "../src/components/ui";
import { color, font, radius, space, themed, type } from "../src/lib/theme";

/**
 * GPS run tracker.
 *
 * Records the member's own route with expo-location, then saves one real
 * workout session row (duration + a note describing the run). Nothing about
 * the run is simulated: if location is refused the tracker cannot start.
 */
export default function RunScreen() {
  const { member } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [status, setStatus] = useState<"idle" | "tracking" | "saving" | "saved">("idle");
  const [seconds, setSeconds] = useState(0);
  const [points, setPoints] = useState<Point[]>([]);
  const [error, setError] = useState<string | null>(null);
  // Kept apart from `error` so the fix (a system settings trip) can be offered
  // as an action rather than buried in the message.
  const [denied, setDenied] = useState(false);
  const watchRef = useRef<Location.LocationSubscription | null>(null);
  const secondsRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Part of the saved note, so a retry after a lost response is recognised.
  const startedRef = useRef<Date | null>(null);

  const stopWatch = useCallback(() => {
    watchRef.current?.remove();
    watchRef.current = null;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  useEffect(() => stopWatch, [stopWatch]);

  const tick = useCallback(() => {
    secondsRef.current += 1;
    setSeconds(secondsRef.current);
  }, []);

  const start = useCallback(async () => {
    setError(null);
    setDenied(false);
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) {
      setDenied(true);
      setError(
        perm.canAskAgain
          ? "Location permission is needed to track your run. Allow it when the phone asks, then try again."
          : "Location permission is off for TwoPlus. Turn it on in system settings, then come back and start the run.",
      );
      return;
    }
    setStatus("tracking");
    startedRef.current = new Date();
    setSeconds(0);
    setPoints([]);
    secondsRef.current = 0;
    const timer = setInterval(tick, 1000);
    watchRef.current = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.Balanced, distanceInterval: 5, timeInterval: 3000 },
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setPoints((prev) => [...prev, { lat: latitude, lon: longitude }]);
      },
    );
    // Keep the interval alongside the watch; cleared when tracking stops.
    timerRef.current = timer;
  }, [tick]);

  const clearTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  // stopWatch clears both the location watch and the 1-second tick; clearTimer
  // is kept separate so stop() can halt the timer before the save attempt
  // without giving up GPS updates it no longer needs anyway.

  const stop = useCallback(async () => {
    clearTimer();
    stopWatch();
    if (!member) return;
    const km = totalKm(points);
    const secs = secondsRef.current;
    if (km < 0.05 || secs < 30) {
      setStatus("idle");
      Alert.alert("Too short to save", "Runs under 50 m or 30 s are not saved.");
      return;
    }
    setStatus("saving");
    try {
      await saveRun({
        memberId: member.id,
        organizationId: member.organization_id,
        durationMinutes: Math.round(secs / 60),
        note: `${runNote(km, secs)} · started ${(startedRef.current ?? new Date()).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`,
      });
      setStatus("saved");
    } catch (e) {
      // The route stays in memory, so the Finish button is also a retry.
      setStatus("tracking");
      setError(
        e instanceof Error
          ? `${e.message} Your run is still here — tap Finish run to try saving again.`
          : "Could not save the run. Tap Finish run to try again.",
      );
    }
  }, [clearTimer, member, points, stopWatch]);

  // Android back while tracking would silently drop the run: ask first.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (status !== "tracking") return false;
      Alert.alert("Stop tracking?", "Leaving now discards this run. Use Stop to save it.", [
        { text: "Keep running", style: "cancel" },
        { text: "Discard", style: "destructive", onPress: () => { stopWatch(); router.back(); } },
      ]);
      return true;
    });
    return () => sub.remove();
  }, [status, stopWatch, router]);

  const km = useMemo(() => totalKm(points), [points]);
  const pace = formatPaceShort(km, seconds);

  if (status === "saved") {
    return (
      <View style={[s.wrap, { paddingTop: insets.top + space.huge }]}>
        <Backdrop />
        <View style={s.badge}>
          <Ionicons name="checkmark" size={34} color={color.success} />
        </View>
        <T variant="h1" style={{ marginTop: space.lg }}>
          Run saved
        </T>
        <T variant="body" tone="muted" align="center" style={{ marginTop: space.sm }}>
          {km.toFixed(2)} km · {formatClock(seconds)}
          {pace ? ` · ${pace}` : ""}
        </T>
        <T variant="caption" tone="faint" align="center" style={{ marginTop: space.xs }}>
          It appears in Train → History
        </T>
        <Button
          label="Done"
          onPress={() => router.back()}
          style={{ marginTop: space.xxl, alignSelf: "stretch", minWidth: 220 }}
        />
        <Pressable
          onPress={() =>
            void Share.share({
              message: `Just ran ${km.toFixed(2)} km in ${formatClock(seconds)}${pace ? ` at ${pace}` : ""} with TwoPlus.fit`,
            })
          }
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Share this run"
          style={{ minHeight: 44, justifyContent: "center" }}
        >
          <T variant="small" tone="muted" style={{ marginTop: space.md }}>
            Share this run
          </T>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[s.wrap, { paddingTop: insets.top + space.huge }]}>
      <Backdrop />
      <T variant="caption" tone="faint">
        {status === "tracking" ? "Tracking" : "Outdoor run"}
      </T>
      <Text style={s.clock}>{formatClock(seconds)}</Text>
      <View style={s.stats}>
        <View style={s.stat}>
          <T variant="caption" tone="faint">
            Distance
          </T>
          <Text style={s.statValue}>{km.toFixed(2)}</Text>
          <T variant="caption" tone="faint">
            km
          </T>
        </View>
        <View style={s.stat}>
          <T variant="caption" tone="faint">
            Pace
          </T>
          <Text style={s.statValue}>{pace ? pace.split(" /km")[0] : "—"}</Text>
          <T variant="caption" tone="faint">
            min / km
          </T>
        </View>
      </View>

      {error ? (
        <View style={s.errorBox}>
          <Ionicons name="warning-outline" size={16} color={color.warning} />
          <T variant="small" tone="warning" style={{ flex: 1 }}>
            {error}
          </T>
        </View>
      ) : null}
      {/* Denial is recoverable: offer the two routes out of it inline. */}
      {denied ? (
        <Row gap={space.sm} style={{ alignSelf: "stretch" }}>
          <Button
            label="Open settings"
            icon="settings-outline"
            variant="secondary"
            compact
            onPress={() => void Linking.openSettings()}
            style={{ flex: 1 }}
          />
          <Button
            label="Try again"
            variant="secondary"
            compact
            onPress={() => void start()}
            style={{ flex: 1 }}
          />
        </Row>
      ) : null}

      {status === "tracking" ? (
        <Button label="Finish run" icon="stop" variant="danger" onPress={() => void stop()} style={s.action} />
      ) : (
        <Button label="Start run" icon="play" onPress={() => void start()} style={s.action} />
      )}
      {status === "idle" ? (
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Leave the run tracker"
          style={{ minHeight: 44, justifyContent: "center" }}
        >
          <T variant="small" tone="muted" style={{ marginTop: space.lg }}>
            Back
          </T>
        </Pressable>
      ) : null}
      <T variant="caption" tone="faint" align="center" style={{ marginTop: space.xxl, maxWidth: 280 }}>
        Keep the app open while you run. The route stays on your device; only distance, time and pace are saved.
      </T>
    </View>
  );
}

const s = themed(() => ({
  wrap: {
    flex: 1,
    backgroundColor: color.canvas,
    alignItems: "center" as const,
    paddingHorizontal: space.xl,
    gap: space.md,
  },
  clock: {
    ...type.timer,
    fontFamily: font.bold,
    color: color.text,
    fontVariant: ["tabular-nums" as const],
  },
  stats: {
    flexDirection: "row" as const,
    gap: space.huge,
    marginTop: space.lg,
  },
  stat: { alignItems: "center" as const, gap: 2 },
  statValue: {
    ...type.h1,
    fontFamily: font.bold,
    color: color.text,
    fontVariant: ["tabular-nums" as const],
  },
  badge: {
    width: 76,
    height: 76,
    borderRadius: radius.pill,
    backgroundColor: color.successSoft,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  errorBox: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: space.sm,
    backgroundColor: color.warningSoft,
    borderRadius: radius.md,
    padding: space.md,
    marginTop: space.md,
    alignSelf: "stretch" as const,
  },
  action: { alignSelf: "stretch" as const, marginTop: space.xl },
}));
