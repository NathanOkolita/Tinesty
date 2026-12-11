import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.nathanokolita.wordshuffle",
  appName: "Tinesty",
  webDir: "out",
  server: {
    // The local test API is served over HTTP on the development LAN.
    // Keeping the Android app shell on HTTP avoids WebView mixed-content blocking.
    androidScheme: "http",
  },
  plugins: {
    CapacitorSQLite: {
      androidIsEncryption: false,
      iosIsEncryption: false,
    },
  },
};

export default config;
