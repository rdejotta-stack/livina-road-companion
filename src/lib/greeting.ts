/** Short, cinematic-style Portuguese greeting for the Livina assistant. */
export function greeting(date: Date, _family = "Santos") {
  const hour = date.getHours();
  const salutation = hour >= 5 && hour < 12 ? "Bom dia" : hour >= 12 && hour < 18 ? "Boa tarde" : "Boa noite";
  return `${salutation}. Sistemas da Livina inicializados. Tudo pronto para sua viagem. Às suas ordens.`;
}
