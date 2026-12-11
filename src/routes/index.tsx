import { createFileRoute } from "@tanstack/react-router";
import { Painel } from "@/components/painel/Painel";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Livina Painel" },
      { name: "description", content: "Tela inicial para a multimídia do Nissan Livina." },
      { property: "og:title", content: "Livina Painel" },
      { property: "og:description", content: "Tela inicial para a multimídia do Nissan Livina." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Painel,
});
