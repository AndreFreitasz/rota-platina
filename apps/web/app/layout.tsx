import "@fontsource-variable/anybody/wdth.css";
import "@fontsource-variable/hanken-grotesk";
// Fontes do catálogo de temas por jogo (só baixam quando um texto usa).
import "@fontsource/cinzel/700.css";
import "@fontsource/bebas-neue/400.css";
import "@fontsource/special-elite/400.css";
import "@fontsource/russo-one/400.css";
import "@fontsource/fredoka/600.css";
import "@fontsource/press-start-2p/400.css";
import "@fontsource/playfair-display/700.css";
import "./globals.css";
import "./album.css";

import type { Metadata, Viewport } from "next";

import { Guarda } from "@/components/Guarda";
import { SessaoProvider } from "@/lib/sessao";

export const metadata: Metadata = {
  title: "Rota Platina",
  description: "Toda platina tem uma rota. Seu guia de troféus com IA.",
};

export const viewport: Viewport = { themeColor: "#16123F", width: "device-width", initialScale: 1 };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <SessaoProvider>
          <Guarda>{children}</Guarda>
        </SessaoProvider>
      </body>
    </html>
  );
}
