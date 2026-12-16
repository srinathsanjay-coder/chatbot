import type { CapacitorConfig } from "@capacitor/cli";

const serverUrl = process.env.CAPACITOR_SERVER_URL?.trim();

const allowedOrigins = [
  "localhost",
  "172.20.10.2",
  "http://localhost:3000",
  "http://172.20.10.2:3000",
  "aetherbot-frontend.onrender.com",
  "aetherbot-backend.onrender.com",
  "aetherbot-saas.web.app",
  "aetherbot-saas.firebaseapp.com",
  "*.web.app",
  "*.onrender.com",
  "*.vercel.app",
];

const config: CapacitorConfig = {
  appId: "ai.aetherbot.saas",
  appName: "AetherBot",
  webDir: "mobile-shell",
  plugins: {
    FirebaseAuthentication: {
      skipNativeAuth: false,
      providers: ["google.com"],
    },
  },
  ...(serverUrl
    ? {
        server: {
          url: serverUrl,
          cleartext: serverUrl.startsWith("http://"),
          allowNavigation: allowedOrigins,
        },
      }
    : {
        server: {
          cleartext: true,
          allowNavigation: allowedOrigins,
        },
      }),
  android: {
    allowMixedContent: true,
  },
};

export default config;
