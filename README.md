# Arenora Bet — PWA & Automated Android APK Build Guide

Arenora Bet is a production-ready Free Fire esports tournament & mini-games platform powered by React, Vite, TypeScript, Tailwind CSS, and Firebase (with real-money INR wallet, manual QR/UPI/Crypto verification, and an Admin Console).

---

## 1. Android Packaging Approach: Capacitor vs TWA (Bubblewrap)

This project uses **Capacitor (`@capacitor/android`)** inside `user-pwa/` (with the existing `twa/` folder preserved if you ever want a separate TWA wrapper):

- **Capacitor (`user-pwa/android`) — Default Choice**:
  - Bundles the production Vite build (`user-pwa/dist`) directly into a native Android WebView APK (`com.arenora.bet`) with `#0D0B24` splash screen, status bar, navigation bar, and adaptive launcher icon generated from `/public/logo.png`.
  - Works reliably even offline or on spotty mobile networks, avoids Chrome custom-tab/Digital Asset Links quirks when sideloading an `.apk` outside the Play Store, and supports native Capacitor plugins (StatusBar, SplashScreen, Push Notifications).
- **TWA (`twa/`)**:
  - Smaller (~2–5 MB) wrapper that renders your live Netlify site inside Chrome and updates without a new APK, but requires Digital Asset Links (`/.well-known/assetlinks.json`) matching your exact signing certificate SHA-256 and depends on Chrome being present.

---

## 2. Generate Your Android Release Keystore (Run Once Locally)

> **CRITICAL WARNING**: Back up your `.jks` keystore file AND passwords (`KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`) in a secure password manager or encrypted cloud backup. **Never commit `.jks` or `.keystore` files to Git.** If you lose this keystore, users cannot install future APK updates over an existing installation (and you cannot update a Play Store listing).

### macOS / Linux
```bash
keytool -genkeypair -v \
  -keystore arenora-release.jks \
  -alias arenora-upload \
  -keyalg RSA -keysize 2048 -validity 10000

# Convert keystore to single-line Base64 for GitHub Secret KEYSTORE_BASE64
base64 -w 0 arenora-release.jks > keystore.b64.txt 2>/dev/null || base64 -i arenora-release.jks | tr -d '\n' > keystore.b64.txt
```

### Windows (PowerShell)
```powershell
keytool -genkeypair -v `
  -keystore arenora-release.jks `
  -alias arenora-upload `
  -keyalg RSA -keysize 2048 -validity 10000

# Convert keystore to single-line Base64 for GitHub Secret KEYSTORE_BASE64
[Convert]::ToBase64String([IO.File]::ReadAllBytes("arenora-release.jks")) | Out-File -Encoding ascii keystore.b64.txt
```

Delete `keystore.b64.txt` after pasting its contents into GitHub Secrets, and move `arenora-release.jks` into safe offline storage (outside your Git repository).

---

## 3. Configure GitHub Repository Secrets

Open your GitHub repository → **Settings → Secrets and variables → Actions → New repository secret** and add:

| Secret Name | Value |
| --- | --- |
| `KEYSTORE_BASE64` | Contents of `keystore.b64.txt` (single-line Base64 of `arenora-release.jks`) |
| `KEYSTORE_PASSWORD` | Password you entered for the keystore (`Enter keystore password`) |
| `KEY_ALIAS` | Alias used in `keytool` (e.g. `arenora-upload`) |
| `KEY_PASSWORD` | Key password (`Enter key password for <alias>`) |
| `GOOGLE_SERVICES_JSON` | *(Optional, for native Firebase/FCM)* Raw JSON or Base64 contents of your `google-services.json` from Firebase Console (package `com.arenora.bet`). Do **not** commit `user-pwa/android/app/google-services.json`. |

---

## 4. Versioning & Triggering an Automated APK Release

Both `versionName` and `versionCode` are managed from a **single source of truth** in `user-pwa/package.json`:

```json
{
  "version": "1.0.1",
  "versionCode": 2
}
```

### Before every new APK release:
1. Increment `"versionCode"` by `+1` (e.g. `1` → `2`) and update `"version"` (e.g. `"1.0.0"` → `"1.0.1"`) in `user-pwa/package.json`.
2. Commit & push to `main`:
   ```bash
   git add user-pwa/package.json
   git commit -m "chore: bump app version to 1.0.1 (build 2)"
   git push origin main
   ```
3. **Option A — Tag Push (Builds APK + AAB & Publishes GitHub Release automatically)**:
   ```bash
   git tag v1.0.1
   git push origin v1.0.1
   ```
4. **Option B — Manual Build (Workflow Dispatch)**:
   - Open GitHub → **Actions → Build Android APK & AAB → Run workflow**.
   - Download `arenora-bet-android-...` (`app-release.apk` and `app-release.aab`) from the workflow run's **Artifacts** section.

---

## 5. Direct APK Download Link & Admin Panel Integration

Once a `v*` tag release completes on a **public** GitHub repository, your latest APK is always available at:

```text
https://github.com/<your-github-username>/<your-repo-name>/releases/latest/download/app-release.apk
```

### Connect to the App (`Profile > Download Arenora App`):
1. Sign in to your Admin Console (`/admin` or your admin Netlify site).
2. Open **Platform / Settings** → **Android APK Download Link Manager**.
3. Paste the direct `.apk` URL above into **Direct APK Download URL**, set **APK Version** (e.g. `1.0.1`), add optional **Release Notes**, and click **Save Festival & APK Config**.
4. Users immediately see the live **Download Android APK** button inside **Profile → Download Arenora App**.

### Private GitHub Repository Note
GitHub Releases download URLs require authentication if the repository is **Private**. If your repo is private:
- Download `app-release.apk` from the GitHub Actions artifact or Release, and either:
  - Upload it to **Firebase Storage** (with public read access for that release path) and paste the download URL into Admin Console, **or**
  - Place it at `user-pwa/public/downloads/app-release.apk` (if small enough) and deploy to Netlify so users download from `https://<your-site>.netlify.app/downloads/app-release.apk`.

---

## 6. Testing the APK on Your Android Phone

### Method A — USB Debugging (`adb`)
```bash
adb install -r app-release.apk
```

### Method B — Direct Phone Download
1. Download `app-release.apk` on your Android phone.
2. Tap the `.apk` file in **Files / Downloads**.
3. If prompted, enable **Allow from this source** / **Install unknown apps** for your browser or file manager.
4. Tap **Install** and open **Arenora Bet**.

---

## 7. Common Errors & Fixes

| Error | Cause | Fix |
| --- | --- | --- |
| `Missing one or more required signing secrets` | One of `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD` is empty | Check exact secret names under **Settings → Secrets and variables → Actions**. |
| `Keystore was tampered with, or password was incorrect` | Wrong `KEYSTORE_PASSWORD`, `KEY_PASSWORD`, or corrupted multiline `KEYSTORE_BASE64` | Re-encode `arenora-release.jks` as a single line without spaces/newlines and update secrets. |
| `App not installed as package appears to be invalid` or `INSTALL_FAILED_VERSION_DOWNGRADE` | Installed APK has higher/same `versionCode` with a different keystore, or older `versionCode` | Always increment `versionCode` in `user-pwa/package.json`; uninstall any old debug/different-key APK before installing the release APK. |
| `google-services plugin` JSON parse error | `GOOGLE_SERVICES_JSON` secret is malformed or truncated | Re-copy raw JSON or single-line Base64 of `google-services.json` matching `com.arenora.bet`. |
| Netlify build fails after adding Capacitor | Netlify command changed or Capacitor Android folder scanned by Vite | Keep Netlify build command as `npm run build` inside `user-pwa` (and `admin-pwa` for root `netlify.toml`); Capacitor files in `user-pwa/android` do not affect Vite builds. |
