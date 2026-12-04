import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.cineai.studio",
  appName: "CineAI Studio",
  webDir: "public",
  server: {
    // The app UI and API remain hosted by the existing Vercel deployment.
    url: "https://cine-ai-studio-nine.vercel.app",
    cleartext: false,
    androidScheme: "https",
  },
};

export default config;
