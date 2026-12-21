import "@fontsource-variable/inter";
import "@fontsource-variable/inter-tight";
import "./globals.css";

import type { Metadata, Viewport } from "next";

import { Navegacao } from "@/components/Navegacao";

export const metadata: Metadata = {
  title: "Rota Platina",
  description: "Toda platina tem uma rota. Seu guia de troféus com IA.",
};

export const viewport: Viewport = { themeColor: "#07080B", width: "device-width", initialScale: 1 };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <div className="casca">
          <Navegacao />
          <main className="conteudo">{children}</main>
        </div>
      </body>
    </html>
  );
}
