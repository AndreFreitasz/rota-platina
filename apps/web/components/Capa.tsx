"use client";

import { useState } from "react";

import { imagemPSN } from "@/lib/temas";

// Arte do jogo vinda da PSN. Sem imagem (ou se falhar), um gradiente com a cor do jogo ocupa o lugar.
export function Capa({
  src,
  largura = 320,
  cor,
  className = "capa",
  carregar = "lazy",
}: {
  src?: string | null;
  largura?: number;
  cor?: string | null;
  className?: string;
  carregar?: "lazy" | "eager";
}) {
  const [falhou, setFalhou] = useState(false);
  const url = falhou ? null : imagemPSN(src, largura);
  const fundo = { background: `linear-gradient(165deg, ${cor ?? "#1d3557"}, #0c1526 70%)` };
  return (
    <span className={className} style={fundo} aria-hidden="true">
      {url && (
        // eslint-disable-next-line @next/next/no-img-element -- export estático, sem otimizador de imagens
        <img src={url} alt="" loading={carregar} decoding="async" referrerPolicy="no-referrer" onError={() => setFalhou(true)} />
      )}
    </span>
  );
}
