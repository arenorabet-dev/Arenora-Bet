# Arenora Bet — Android APK, AAB & TWA Release Guide

## 1. Architecture Approach
- **Primary (TWA / Trusted Web Activity)**: `user-pwa` is 100% TWA-ready (`manifest.webmanifest`, `manifest.json`, Service Worker, `offline.html`, and `/.well-known/assetlinks.json`), with a ready-to-use Bubblewrap config in `twa/twa-manifest.json`. A pure TWA produces a ~2–5 MB APK that auto-updates whenever you deploy `user-pwa` to Netlify.
- **Built-in Hybrid Android App (`:app`)**: The Android Gradle project (`com.aistudio.arenorabet.x7k9pm`) bundles `user-pwa/dist` into `app/src/main/assets/www/` via `WebViewAssetLoader` (`https://appassets.androidplatform.net`) **and** includes `androidx.browser` TWA support (`ENABLE_TWA_MODE=true` + `PWA_LIVE_URL`). This gives you:
  - Immediate fullscreen standalone UX with zero URL bar (works offline + online + inside `/admin`).
  - Native `#0D0B24` splash screen, status/nav bar, adaptive gold-crown launcher icon, pull-to-refresh, smart Back confirmation, Android App Links (`https://arenora.netlify.app/tournament/:id`), native Share sheet, optional `FLAG_SECURE` when viewing Room ID/Password, and FCM push notifications (`ArenoraMessagingService`).

---

## 2. Requirements (Windows / macOS / Linux)
- **JDK 17 or JDK 21** (`java -version`)
- **Android SDK** (API 36 Build Tools & Platform Tools)
- **Node.js 18+** (`node -v`, for `user-pwa` builds & optional Bubblewrap CLI)

---

## 3. Generate Your Private Release Keystore & SHA-256
> **CRITICAL**: Store `arenora-release.keystore` and its passwords in a password manager. Never commit keystores to Git (`.gitignore` already blocks `*.keystore` and `*.jks`). If you lose this keystore, you cannot publish updates to an existing Google Play listing.

### macOS / Linux
```bash
keytool -genkeypair -v \
  -keystore arenora-release.keystore \
  -alias upload \
  -keyalg RSA -keysize 2048 -validity 10000

keytool -list -v -keystore arenora-release.keystore -alias upload
```

### Windows (PowerShell)
```powershell
keytool -genkeypair -v `
  -keystore arenora-release.keystore `
  -alias upload `
  -keyalg RSA -keysize 2048 -validity 10000

keytool -list -v -keystore arenora-release.keystore -alias upload
```

Copy the **SHA256** fingerprint from the output and paste it into `user-pwa/public/.well-known/assetlinks.json` (replacing `REPLACE_WITH_YOUR_ARENORA_RELEASE_KEYSTORE_SHA256_FINGERPRINT`). Then redeploy `user-pwa` to Netlify.

---

## 4. Verify Digital Asset Links on Netlify
After deploying `user-pwa` to Netlify, confirm `assetlinks.json` is NOT overridden by the SPA redirect and returns `application/json`:

```bash
curl -i https://arenora.netlify.app/.well-known/assetlinks.json
```

Expected headers:
- `HTTP/2 200`
- `content-type: application/json; charset=utf-8`
- Valid JSON array containing `"package_name": "com.aistudio.arenorabet.x7k9pm"` and your SHA-256 fingerprint.

Once live, verify via Google Digital Asset Links API:
`https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://arenora.netlify.app&relation=delegate_permission/common.handle_all_urls`

---

## 5. Build Signed Release APK & Play Store AAB

### Option A — Android Gradle Build (Includes Offline Arena + Deep Links + FCM)
1. Build and sync latest `user-pwa` bundle into Android assets:
   ```bash
   npm --prefix user-pwa run build
   rm -rf app/src/main/assets/www/*
   cp -r user-pwa/dist/* app/src/main/assets/www/
   ```
2. Set signing environment variables and build **Release APK** + **Play Store AAB**:
   - **macOS / Linux**:
     ```bash
     export KEYSTORE_PATH="$(pwd)/arenora-release.keystore"
     export STORE_PASSWORD="YOUR_STORE_PASSWORD"
     export KEY_PASSWORD="YOUR_KEY_PASSWORD"
     ./gradlew :app:assembleRelease :app:bundleRelease
     ```
   - **Windows (PowerShell)**:
     ```powershell
     $env:KEYSTORE_PATH = "$PWD\arenora-release.keystore"
     $env:STORE_PASSWORD = "YOUR_STORE_PASSWORD"
     $env:KEY_PASSWORD = "YOUR_KEY_PASSWORD"
     .\gradlew.bat :app:assembleRelease :app:bundleRelease
     ```
   - Outputs:
     - Signed APK: `app/build/outputs/apk/release/app-release.apk`
     - Play Store AAB: `app/build/outputs/bundle/release/app-release.aab`

### Option B — Pure Lightweight TWA via Bubblewrap CLI (~2–5 MB)
Once `user-pwa` is deployed on your Netlify URL (`https://arenora.netlify.app`):
```bash
npm install -g @bubblewrap/cli
cd twa
bubblewrap update
bubblewrap build
```
Bubblewrap outputs `app-release-signed.apk` and `app-release-bundle.aab`.

---

## 6. Installing, Testing & Releasing Updates
- **Install APK via ADB**: `adb install -r app/build/outputs/apk/release/app-release.apk`
- **Test Deep Links**:
  `adb shell am start -W -a android.intent.action.VIEW -d "https://arenora.netlify.app/tournament/DEMO123" com.aistudio.arenorabet.x7k9pm`
- **Test AssetLinks Verification**:
  `adb shell pm get-app-links com.aistudio.arenorabet.x7k9pm`
- **Next Version Release**: Increment `versionCode` (+1) and `versionName` (e.g. `"1.0.1"`) in `app/build.gradle.kts` before building a new APK/AAB.

---

## 7. Google Play Store Submission & Policy Checklist
1. **Store Listing Title Recommendation**: Having **"Bet"** in a Play Store title often triggers automated Real-Money Gambling review rejections. Set your Play Store primary title to **"Arenora — Esports Arena"** or **"Arenora Gaming"** (while keeping virtual coins copy everywhere).
2. **Required Disclosures (Already Added In-App)**:
   - `"Virtual coins only. No real money. No cash-out."`
   - `18+ Entertainment Only`
   - `/privacy` (Privacy Policy) & `/terms` (Terms & Fair Play)
   - `"Not affiliated with Garena Free Fire."`
3. **FCM Push Notifications**: In Firebase Console -> Cloud Messaging, use topic `arenora_all` or individual device tokens with `data.deepPath = "/tournament/<ID>"` to open matches directly on notification tap.
