/** A family-neutral welcome, never a driver name. */
export function greeting(_date: Date, family = "Santos") {
  return `Olá, Família ${family.trim() || "Santos"}. Tudo bem? Podemos começar?`;
}
export function shouldGreet(lastAt: number, now: number) { return lastAt === 0 || now - lastAt >= 60000; }
