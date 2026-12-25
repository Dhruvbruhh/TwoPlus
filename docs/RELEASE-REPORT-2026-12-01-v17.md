# TwoPlus member app 1.0.1 (versionCode 17): 1 Dec 2026

Premium UI pass toward the divveflow dark-premium look, on the existing
liquid-glass base. Supersedes v16.

## What changed (commit beceb86)

- Real frosted glass (expo-blur, new native module) behind the floating nav
  dock and the login card. Tints dropped so content frosts through instead of
  being hidden. New Frost primitive in ui.tsx.
- Larger, tighter display (40->46) and h1 (28->32) type.
- Soft accent glow on the primary button.
- Cards kept as translucent glass (no per-card blur) for GPU headroom.

Earlier uncommitted glass WIP was checkpointed first (commit 74d44e2).

## Build

expo-blur is native, so expo prebuild regenerated android/ (versionCode 17).
Re-applied after prebuild: release signingConfig (keystore.properties) and the
C:/cxx cmake staging path; restored keystore.properties + local.properties.
Gradle assembleRelease + bundleRelease, 10m16s.

## Artifacts (`release/mobile/`, gitignored)

| File | SHA-256 |
|---|---|
| TwoPlus-1.0.1-17-android-member.apk | `d196a8878904f1a769ae65a1f181995b8a4e2316c953d89921f1b503b3668057` |
| TwoPlus-1.0.1-17-android-member.aab | `1dbeb966172f38fe81388683233d3edc9c011d25d91624e25a61265263e54eba` |

aapt2: fit.twoplus.member, versionCode 17, versionName 1.0.1. apksigner v2 cert
`4ea08dc0...eed7` (same release key). AAB jar verified. expo-blur/BlurView
present in the JS bundle.

## Checks

70/70 mobile tests, tsc clean, lint unchanged at 10. Login verified in the Expo
web preview (frosted card, larger title, glowing primary button).

**Not verified on a device:** BlueStacks was uninstalled from this PC, so v17
was not installed or run. Nav-dock blur and the auth-gated screens are unseen.
No store submission.
