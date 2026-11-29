# Arenora Bet — Admin Web PWA

Standalone React + TypeScript + Vite PWA Admin Console connected directly to Arenora Bet's Firebase Authentication and Cloud Firestore database. Designed for desktop, Android Chrome, and **iOS Safari** (`Add to Home Screen` standalone mode).

## Deploy from GitHub to Netlify

1. Push the repository to GitHub.
2. In Netlify, choose **Add new site -> Import an existing project** and select your GitHub repository.
3. Configure build settings (or keep `admin-pwa/netlify.toml` active by setting Base directory):
   - **Base directory:** `admin-pwa`
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
4. Optional environment variables (if switching Firebase projects; defaults are pre-wired):
   - Copy keys from `.env.example` into **Netlify -> Site configuration -> Environment variables**.
5. Deploy!

## Install on iPhone / iPad (iOS Safari)

1. Open your deployed Netlify URL in **Safari** on iOS.
2. Tap the **Share** button (`⎙` at the bottom or top bar).
3. Scroll down and tap **Add to Home Screen** (`+`).
4. Launch **Arenora Admin** from your iPhone Home Screen in full-screen standalone mode with safe-area insets.

## Install on Android / Desktop Chrome

- Click the **Install App** button inside the top header banner or browser address bar prompt.

## Admin Features Included

- **Live Big/Small & Gali/Disawar Pool Monitor:** View real-time stakes across `BIG`, `SMALL`, digits `0–9`, and Jodis `00–99` with payout liability calculation.
- **Manual OR Auto (Least-Payout) Settlement:** Toggle `MANUAL` vs `AUTO` mode per round, run 1-tap Auto-Settle (lowest total payout liability), or settle manually.
- **UPI & Crypto (USDT) Payments:** Configure UPI ID/QR, Crypto Network (`USDT TRC20`), Admin Wallet Address, USDT-to-INR conversion rate, and approve/reject manual UTR/TxHash deposits and UPI/Bank/Crypto withdrawals.
- **Free Fire Lobbies, Referrals, Users/KYC, Support Tickets & Audit Logs.**
