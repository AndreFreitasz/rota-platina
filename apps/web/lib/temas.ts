import type { CSSProperties } from "react";

import type { Tema } from "./tipos";

// Catálogo de temas por gênero. Fontes livres (OFL) empacotadas no app — nunca as fontes oficiais dos jogos.
export const TEMAS: Record<Tema, { fonte: string; peso: number; escala: number; espaco: string; altura: number; caixa?: "uppercase" }> = {
  padrao: { fonte: "var(--fonte-titulo)", peso: 700, escala: 1, espaco: "-0.02em", altura: 1.08 },
  fantasia: { fonte: "'Cinzel', serif", peso: 700, escala: 0.92, espaco: "0.02em", altura: 1.15 },
  acao: { fonte: "'Bebas Neue', sans-serif", peso: 400, escala: 1.22, espaco: "0.03em", altura: 1.02 },
  terror: { fonte: "'Special Elite', monospace", peso: 400, escala: 0.95, espaco: "0", altura: 1.15 },
  esporte: { fonte: "'Russo One', sans-serif", peso: 400, escala: 0.95, espaco: "0.01em", altura: 1.05, caixa: "uppercase" },
  ludico: { fonte: "'Fredoka', sans-serif", peso: 600, escala: 1.05, espaco: "0", altura: 1.1 },
  retro: { fonte: "'Press Start 2P', monospace", peso: 400, escala: 0.62, espaco: "0", altura: 1.45 },
  narrativa: { fonte: "'Playfair Display', serif", peso: 700, escala: 1, espaco: "-0.01em", altura: 1.12 },
};

const PADRAO_BASE = "#141824";
const PADRAO_DESTAQUE = "#8ec2ff";

function hexValido(cor?: string | null): string | null {
  return cor && /^#[0-9a-f]{6}$/i.test(cor) ? cor : null;
}

// Variáveis CSS do tema de um jogo. Os componentes usam --tema-fonte, --tema-base, --tema-destaque e --tema-escala.
export function estiloDoTema(tema?: Tema | null, base?: string | null, destaque?: string | null): CSSProperties {
  // Object.hasOwn: um tema estranho vindo da API ("constructor", "__proto__") cai no padrão.
  const t = tema && Object.hasOwn(TEMAS, tema) ? TEMAS[tema] : TEMAS.padrao;
  return {
    "--tema-fonte": t.fonte,
    "--tema-peso": t.peso,
    "--tema-escala": t.escala,
    "--tema-espaco": t.espaco,
    "--tema-altura": t.altura,
    "--tema-caixa": t.caixa ?? "none",
    "--tema-base": hexValido(base) ?? PADRAO_BASE,
    "--tema-destaque": hexValido(destaque) ?? PADRAO_DESTAQUE,
  } as CSSProperties;
}

// Imagens de image.api.playstation.com aceitam ?w= para vir no tamanho certo (menos dados no celular).
export function imagemPSN(url?: string | null, largura = 480): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    const daPlayStation = u.hostname === "image.api.playstation.com" || u.hostname.endsWith(".playstation.net");
    if (u.protocol !== "https:" || !daPlayStation || u.username || u.password || (u.port && u.port !== "443")) return null;
    // Só as artes da loja (/vulcan/) aceitam ?w=; ícones de troféu vão como estão.
    if (u.hostname === "image.api.playstation.com" && u.pathname.startsWith("/vulcan/") && !u.search) {
      u.searchParams.set("w", String(largura));
    }
    return u.toString();
  } catch {
    return null;
  }
}
