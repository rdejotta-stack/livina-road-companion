import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  // Keep the test launcher isolated from the original APK21 installation.
  appId: "br.com.livinapainel.teste",
  appName: "Livina Painel Teste",
  webDir: "dist/client",
  android: { allowMixedContent: false },
};

export default config;
