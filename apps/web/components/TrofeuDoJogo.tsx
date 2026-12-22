"use client";

import { useState } from "react";

import { estiloDoTema, imagemPSN } from "@/lib/temas";
import type { MetaJogo } from "@/lib/tipos";

import { Emblema } from "./Emblema";
import { anel } from "./facetas";

// Troféu personalizado de uma platina: a capa do jogo lapidada como uma gema,
// com o engaste nas cores do jogo e o diamante da platina cravado na ponta.
// Desenho em 100×120; a capa ocupa o contorno de dentro. Sempre decorativo (o nome fica em texto).
const FORA = [[22, 2], [78, 2], [98, 24], [98, 70], [50, 118], [2, 70], [2, 24]] as const;
const DENTRO = [[26, 9], [74, 9], [91, 27], [91, 67], [50, 108], [9, 67], [9, 27]] as const;
const FACETAS = anel(FORA, DENTRO, 50, 56);

function inicial(nome: string) {
  return (nome.trim()[0] ?? "").toUpperCase();
}

// Sem "tamanho", a largura vem do CSS (--tam), para mudar entre celular e desktop.
export function TrofeuDoJogo({ nome, meta, tamanho }: { nome: string; meta: MetaJogo; tamanho?: number }) {
  const [falhou, setFalhou] = useState<string | null>(null);
  const url = imagemPSN(meta.capa ?? meta.fundo, 360);
  const estilo = { ...estiloDoTema(meta.tema, meta.cor_base, meta.cor_destaque), ...(tamanho ? { "--tam": `${tamanho}px` } : {}) } as React.CSSProperties;
  return (
    <span className="trofeu-jogo" style={estilo} aria-hidden="true">
      <svg className="trofeu-jogo__engaste" viewBox="0 0 100 120" focusable="false">
        {FACETAS.map((f, i) => (
          <polygon key={i} points={f.pontos} style={{ fill: `var(--m${f.tom})` }} />
        ))}
      </svg>
      <span className="trofeu-jogo__capa">
        {url && falhou !== url ? (
          // eslint-disable-next-line @next/next/no-img-element -- export estático
          <img src={url} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFalhou(url)} />
        ) : (
          <span className="trofeu-jogo__inicial tema-titulo">{inicial(nome)}</span>
        )}
      </span>
      <svg className="trofeu-jogo__vidro" viewBox="0 0 100 120" focusable="false">
        <polygon points="26,9 50,9 24,50 9,40 9,27" style={{ fill: "var(--texto)" }} opacity={0.13} />
        <polygon points={DENTRO.map((p) => p.join(",")).join(" ")} fill="none" style={{ stroke: "var(--m3)" }} strokeWidth={1.1} opacity={0.85} />
      </svg>
      <span className="trofeu-jogo__selo">
        <Emblema nivel="platina" tamanho={20} decorativo />
      </span>
    </span>
  );
}
