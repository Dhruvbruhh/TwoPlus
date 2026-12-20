# TwoPlus member app 1.0.1 (versionCode 16): 1 Dec 2026

Adds the openGym-inspired features (ideas only; no AGPL code). Built on top of
the committed liquid-glass redesign plus the uncommitted glass tweaks in the
working tree at build time.

## New in this build (commits e30d844, ce31680)

- Muscle map: Train "Muscles" pane, schematic front/back body shaded by
  training volume (react-native-svg).
- Per-exercise history + personal records (heaviest, Epley 1RM, best set).
- Import workouts from Strong / Hevy / FitNotes CSV (Tools -> Import workouts).
  New native modules: expo-document-picker, expo-file-system -- this is why a
  prebuild + native rebuild was needed.

## Build

expo prebuild regenerated android/ (versionCode from app.json = 16). Re-applied
after prebuild: the release signingConfig (reads keystore.properties) and the
`C:/cxx` cmake staging path; restored keystore.properties and local.properties.
Gradle assembleRelease + bundleRelease, 13m56s.

## Artifacts (`release/mobile/`, gitignored)

| File | SHA-256 |
|---|---|
| TwoPlus-1.0.1-16-android-member.apk | `338c9ad7128e3d9147b38620d82853c9759d958719bd4c1f34e15b74dda51fc4` |
| TwoPlus-1.0.1-16-android-member.aab | `226812918d9747165e41f61cb402218729a00ac7631cf5c4197987181528e3e5` |

aapt2: fit.twoplus.member, versionCode 16, versionName 1.0.1. apksigner v2 cert
`4ea08dc0...eed7` (same release key). AAB `jar verified`. The bundle contains
the Import, Muscles, History and parseWorkoutCsv code (4/4 strings found).

## Checks

70/70 mobile tests (muscles.test.mjs, import-csv.test.mjs added), tsc clean,
lint unchanged at 10.

**Not verified on a device:** BlueStacks was uninstalled since the last
session, so v16 was not installed or run anywhere. No store submission.
