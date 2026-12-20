import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { Stack, router as appRouter, usePathname, useRouter, useSegments, type ErrorBoundaryProps } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold } from "@expo-google-fonts/space-grotesk";
import { JetBrainsMono_500Medium, JetBrainsMono_700Bold } from "@expo-google-fonts/jetbrains-mono";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { AuthProvider, useAuth, type SwitchConflict } from "../src/lib/auth";
import { Button, T } from "../src/components/ui";
import { ConfettiHost, ToastHost } from "../src/components/effects";
import { color, space, subscribeTheme, theme } from "../src/lib/theme";

/**
 * Root layout: fonts, safe area, auth, and the redirect that decides whether
 * the member sees login or the app.
 *
 * The redirect lives above the navigator rather than in each screen so a
 * signed-out session can never flash a tab bar for a frame.
 */
/**
 * A screen that throws shows this instead of a blank window. Expo Router
 * renders it in place of the route that failed; retry re-mounts that route.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.canvas, padding: space.xl, justifyContent: "center", gap: space.lg }}>
      <T variant="h1">Something went wrong</T>
      <T tone="muted">
        This screen hit an error. Your logged workouts and queued changes are safe on this phone. Try again, or
        close and reopen the app.
      </T>
      <T variant="caption" tone="faint">
        {error.message}
      </T>
      <Button label="Try again" onPress={() => void retry()} />
    </SafeAreaView>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    JetBrainsMono_500Medium,
    JetBrainsMono_700Bold,
  });
  const version = useSyncExternalStore(subscribeTheme, () => theme.version);
  // Remounting resets the navigator, so return to the screen the member was on.
  const pathname = usePathname();
  const lastPath = useRef(pathname);
  const lastVersion = useRef(version);
  useEffect(() => {
    if (version === lastVersion.current) {
      lastPath.current = pathname;
      return;
    }
    lastVersion.current = version;
    const back = lastPath.current;
    // shortcut: restores the path only, not scroll position or the open pane; keep per-screen state outside the tree if members notice.
    const id = setTimeout(() => {
      if (back && back !== "/") appRouter.replace(back as never);
    }, 0);
    return () => clearTimeout(id);
  }, [version, pathname]);

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, backgroundColor: color.canvas, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={color.textMuted} />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: color.canvas }}>
      <SafeAreaProvider>
        <AuthProvider>
          <StatusBar style={theme.dark ? "light" : "dark"} />
          {/* A theme change swaps every token, so the screens remount once to pick them up. */}
          <Gate key={version} />
          <ToastHost />
          <ConfettiHost />
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function Gate() {
  const { ready, session, switchConflict, resolveSwitch } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (!ready) return;
    const onLogin = segments[0] === "login";
    if (!session && !onLogin) router.replace("/login");
    if (session && onLogin) router.replace("/");
  }, [ready, session, segments, router]);

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: color.canvas, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={color.textMuted} />
      </View>
    );
  }

  // A different account signed in while the previous one still had unsent
  // writes. The app stays behind this until the member chooses.
  if (switchConflict) return <SwitchPrompt conflict={switchConflict} onResolve={resolveSwitch} />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: color.canvas },
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen name="login" options={{ animation: "fade" }} />
      <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
      <Stack.Screen name="workout" options={{ presentation: "fullScreenModal", animation: "slide_from_bottom" }} />
      <Stack.Screen name="run" options={{ presentation: "fullScreenModal", animation: "slide_from_bottom" }} />
      <Stack.Screen name="scan" options={{ presentation: "fullScreenModal", animation: "slide_from_bottom" }} />
      <Stack.Screen name="exercise" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
      <Stack.Screen name="import" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
      <Stack.Screen name="assistant" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
    </Stack>
  );
}

function SwitchPrompt({
  conflict,
  onResolve,
}: {
  conflict: SwitchConflict;
  onResolve: (action: "discard" | "keep") => Promise<void>;
}) {
  const [busy, setBusy] = useState<"discard" | "keep" | null>(null);

  function choose(action: "discard" | "keep") {
    setBusy(action);
    void onResolve(action);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.canvas }} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: space.xl, gap: space.lg }}>
        <View style={{ gap: space.sm }}>
          <T variant="h2">Unsent changes from the last account</T>
          <T variant="small" tone="muted">
            A different account is signed in on this phone. These changes were made offline by the previous
            account and never reached the gym:
          </T>
        </View>
        <View style={{ gap: space.xs }}>
          {conflict.items.map((item) => (
            <T key={item.key} variant="small">
              {item.label}
            </T>
          ))}
        </View>
        <View style={{ gap: space.sm }}>
          <Button
            label="Discard and continue"
            variant="danger"
            loading={busy === "discard"}
            disabled={busy !== null}
            onPress={() => choose("discard")}
          />
          <Button
            label="Keep for that account"
            variant="secondary"
            loading={busy === "keep"}
            disabled={busy !== null}
            onPress={() => choose("keep")}
          />
          <T variant="caption" tone="faint">
            Kept changes stay on this phone for that account and are removed if this account signs out.
          </T>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
