// Deixa a tela do painel em dist/client (pasta que o Capacitor copia para o APK).
// Dependendo de onde o build roda (Lovable, GitHub ou seu computador), o Vite
// pode gravar a tela em dist/client ou em .output/public; aqui unificamos.
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";

const TARGET = "dist/client";
const CANDIDATES = [TARGET, ".output/public"];

if (process.argv[2] === "clean") {
  rmSync("dist", { recursive: true, force: true });
  rmSync(".output", { recursive: true, force: true });
  process.exit(0);
}

const source = CANDIDATES.find((dir) => existsSync(`${dir}/index.html`));
if (!source) {
  console.error("Não encontrei a tela montada (index.html) em " + CANDIDATES.join(" nem em ") + ".");
  process.exit(1);
}
if (source !== TARGET) {
  rmSync(TARGET, { recursive: true, force: true });
  mkdirSync(TARGET, { recursive: true });
  cpSync(source, TARGET, { recursive: true });
}
console.log(`Tela do painel pronta em ${TARGET} (origem: ${source}).`);
