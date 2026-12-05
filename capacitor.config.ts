import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "br.com.livinapainel",
  appName: "Livina Painel",
  webDir: "dist/client",
  android: { allowMixedContent: false },
};

export default config;
