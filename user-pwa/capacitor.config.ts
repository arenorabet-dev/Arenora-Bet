import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.arenora.bet",
  appName: "Arenora Bet",
  webDir: "dist",
  backgroundColor: "#0D0B24",
  server: {
    androidScheme: "https"
  },
  android: {
    backgroundColor: "#0D0B24",
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: "#0D0B24",
      androidScaleType: "CENTER_INSIDE",
      showSpinner: false
    },
    StatusBar: {
      overlaysWebView: false,
      style: "DARK",
      backgroundColor: "#0D0B24"
    }
  }
};

export default config;
