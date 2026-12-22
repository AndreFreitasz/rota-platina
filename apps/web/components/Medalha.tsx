"use client";

import { useId } from "react";

import type { Medalha as DadosMedalha } from "@/lib/perfil";

import { Emblema } from "./Emblema";
import { anel, corDoTom, faisca, poligono } from "./facetas";
import { GemaDiamante } from "./Moldura";

// Conquistas desenhadas, uma silhueta por família (para não depender só da cor):
// platinas = medalha com fita · troféus = escudo · horas = selo serrilhado.
// O metal (bronze → diamante) vem de data-metal; bloqueada vira silhueta pelo CSS.
// Desenho em 100×120. Sempre decorativa: o título e o progresso ficam em texto ao lado.

function Gema({ metal, x, y, tamanho }: { metal: DadosMedalha["metal"]; x: number; y: number; tamanho: number }) {
  if (metal === "diamante") return <GemaDiamante x={x} y={y} tamanho={tamanho} />;
  const nivel = metal === "bronze" || metal === "prata" || metal === "ouro" || metal === "platina" ? metal : "platina";
  return (
    <g transform={`translate(${x - tamanho / 2} ${y - tamanho / 2})`}>
      <Emblema nivel={nivel} tamanho={tamanho} decorativo />
    </g>
  );
}

function Metal({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" style={{ stopColor: "var(--m3)" }} />
      <stop offset="0.45" style={{ stopColor: "var(--m2)" }} />
      <stop offset="1" style={{ stopColor: "var(--m0)" }} />
    </linearGradient>
  );
}

function Placa({ y, valor }: { y: number; valor: string }) {
  const largura = Math.max(30, valor.length * 6.6 + 14);
  return (
    <g className="medalha__placa">
      <rect x={50 - largura / 2} y={y} width={largura} height={14} rx={7} style={{ fill: "var(--fundo)", stroke: "var(--m2)" }} strokeWidth={1.2} />
      <text x={50} y={y + 10.2} textAnchor="middle" style={{ fill: "var(--m3)" }}>
        {valor}
      </text>
    </g>
  );
}

function Platinas({ m, uid }: { m: DadosMedalha; uid: string }) {
  const facetas = anel(poligono(20, 34, 50, 78), poligono(20, 27.5, 50, 78), 50, 78);
  return (
    <>
      <polygon points="24,2 44,2 58,52 40,56" style={{ fill: "var(--m1)" }} />
      <polygon points="31,2 37,2 52,53.5 46,54.5" style={{ fill: "var(--m3)" }} opacity={0.55} />
      <polygon points="56,2 76,2 60,56 42,52" style={{ fill: "var(--m0)" }} />
      <polygon points="63,2 69,2 54,54.5 48,53.5" style={{ fill: "var(--m2)" }} opacity={0.5} />
      <g clipPath={`url(#${uid}-forma)`}>
        {facetas.map((f, i) => (
          <polygon key={i} points={f.pontos} style={{ fill: corDoTom(f.tom) }} />
        ))}
        <circle cx={50} cy={78} r={27.5} style={{ fill: "var(--m0)" }} />
        <circle cx={50} cy={78} r={27.5} style={{ fill: "var(--fundo)" }} opacity={0.5} />
        <circle cx={50} cy={78} r={24.5} fill="none" style={{ stroke: "var(--m3)" }} strokeWidth={0.8} opacity={0.4} />
      </g>
      <Gema metal={m.metal} x={50} y={73} tamanho={m.metal === "diamante" ? 30 : 26} />
      <Placa y={89} valor={m.marcoCurto} />
      <defs>
        <clipPath id={`${uid}-forma`}>
          <circle cx={50} cy={78} r={34} />
        </clipPath>
      </defs>
    </>
  );
}

const ESCUDO = "M50 6 L88 18 V54 C88 80 71 98 50 110 C29 98 12 80 12 54 V18 Z";
const ESCUDO_DENTRO = "M50 14.5 L80 24 V54 C80 75 67 89.5 50 100 C33 89.5 20 75 20 54 V24 Z";

function Trofeus({ m, uid }: { m: DadosMedalha; uid: string }) {
  return (
    <>
      <defs>
        <Metal id={`${uid}-metal`} />
        <clipPath id={`${uid}-forma`}>
          <path d={ESCUDO} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${uid}-forma)`}>
        <path d={ESCUDO} fill={`url(#${uid}-metal)`} />
        <path d={ESCUDO_DENTRO} style={{ fill: "var(--m0)" }} />
        <path d={ESCUDO_DENTRO} style={{ fill: "var(--fundo)" }} opacity={0.5} />
        <path d={ESCUDO_DENTRO} fill="none" style={{ stroke: "var(--m3)" }} strokeWidth={1} opacity={0.45} />
      </g>
      {/* Taça */}
      <path d="M38 32 H62 V42 C62 49.5 56.6 55 50 55 C43.4 55 38 49.5 38 42 Z" style={{ fill: "var(--m2)" }} />
      <path d="M41.5 34.5 H45 V42 C45 46 46.5 49 48.5 51 C44 50 41.5 46.5 41.5 42 Z" style={{ fill: "var(--m3)" }} opacity={0.8} />
      <path d="M38 35 H32.5 C32.5 43 35.5 46 39.2 46.5 M62 35 H67.5 C67.5 43 64.5 46 60.8 46.5" fill="none" style={{ stroke: "var(--m2)" }} strokeWidth={2.6} strokeLinecap="round" />
      <path d="M47.5 55 H52.5 V62 H47.5 Z M41 62 H59 L60.5 68 H39.5 Z" style={{ fill: "var(--m2)" }} />
      {/* Faixa com o número */}
      <polygon points="4,76 96,76 91,84.5 96,93 4,93 9,84.5" style={{ fill: "var(--m1)" }} />
      <polygon points="4,76 96,76 93.5,80.5 6.5,80.5" style={{ fill: "var(--m3)" }} opacity={0.45} />
      <text className="medalha__faixa" x={50} y={88.6} textAnchor="middle" style={{ fill: "var(--fundo)" }}>
        {m.marcoCurto}
      </text>
    </>
  );
}

const SERRA = poligono(32, [46, 41.5], 50, 54)
  .map(([x, y]) => `${x},${y}`)
  .join(" ");

function Horas({ m, uid }: { m: DadosMedalha; uid: string }) {
  return (
    <>
      <defs>
        <Metal id={`${uid}-metal`} />
        <clipPath id={`${uid}-forma`}>
          <polygon points={SERRA} />
        </clipPath>
      </defs>
      <polygon points="33,86 47,91 42,118 35.5,111.5 28.5,115" style={{ fill: "var(--m0)" }} />
      <polygon points="67,86 53,91 58,118 64.5,111.5 71.5,115" style={{ fill: "var(--m1)" }} />
      <g clipPath={`url(#${uid}-forma)`}>
        <rect x={0} y={0} width={100} height={110} fill={`url(#${uid}-metal)`} />
        <circle cx={50} cy={54} r={35} style={{ fill: "var(--m0)" }} />
        <circle cx={50} cy={54} r={35} style={{ fill: "var(--fundo)" }} opacity={0.5} />
        <circle cx={50} cy={54} r={32} fill="none" style={{ stroke: "var(--m3)" }} strokeWidth={0.8} opacity={0.45} />
      </g>
      {/* Ampulheta */}
      <path d="M42 28 H58 M42 52 H58" style={{ stroke: "var(--m3)" }} strokeWidth={2.2} strokeLinecap="round" />
      <path d="M44 28 V31 C44 34.5 46.5 36.8 50 40 C53.5 36.8 56 34.5 56 31 V28 Z" style={{ fill: "var(--m2)" }} />
      <path d="M44 52 V49 C44 45.5 46.5 43.2 50 40 C53.5 43.2 56 45.5 56 49 V52 Z" style={{ fill: "var(--m2)" }} opacity={0.55} />
      <path d="M46 52 C46 49.5 48 48 50 46.5 C52 48 54 49.5 54 52 Z" style={{ fill: "var(--m3)" }} />
      <text className="medalha__numero" x={50} y={72} textAnchor="middle" style={{ fill: "var(--m3)" }}>
        {m.marcoCurto}
      </text>
    </>
  );
}

// Silhueta de cada família, para recortar o brilho (em unidades da caixa: 100 × 120 vira 0–1).
const CAIXA = "scale(0.01 0.008333)";
function Silhueta({ familia }: { familia: DadosMedalha["familia"] }) {
  if (familia === "platinas") return <circle cx={50} cy={78} r={34} transform={CAIXA} />;
  if (familia === "trofeus") return <path d={ESCUDO} transform={CAIXA} />;
  return <polygon points={SERRA} transform={CAIXA} />;
}

// O brilho que passa uma vez nas desbloqueadas fica numa camada HTML por cima do desenho, recortada
// pela silhueta (clip-path com o clipPath do SVG). A faixa só anda em transform e muda a opacidade
// (CSS, no compositor): o SVG não refaz layout nem pinta a cada quadro. Bloqueadas não têm brilho.
// "brilhar" diz quando ele passa (Conquistas liga quando a família aparece na tela).
// Movimento reduzido: o CSS esconde a camada.
export function Medalha({ medalha, tamanho = 72, brilhar = true }: { medalha: DadosMedalha; tamanho?: number; brilhar?: boolean }) {
  const uid = useId().replace(/:/g, "");
  return (
    <>
      <svg
        className={medalha.feita ? "medalha" : "medalha medalha--bloqueada"}
        data-metal={medalha.metal}
        data-familia={medalha.familia}
        viewBox="0 0 100 120"
        width={tamanho}
        height={tamanho * 1.2}
        aria-hidden="true"
        focusable="false"
      >
        {medalha.familia === "platinas" ? <Platinas m={medalha} uid={uid} /> : medalha.familia === "trofeus" ? <Trofeus m={medalha} uid={uid} /> : <Horas m={medalha} uid={uid} />}
        {medalha.feita && medalha.metal === "diamante" && (
          <>
            <polygon points={faisca(84, 50, 6)} style={{ fill: "var(--diamante-3)" }} />
            <polygon points={faisca(16, 62, 4)} style={{ fill: "var(--diamante-3)" }} />
          </>
        )}
        {medalha.feita && (
          <defs>
            <clipPath id={`${uid}-brilho`} clipPathUnits="objectBoundingBox">
              <Silhueta familia={medalha.familia} />
            </clipPath>
          </defs>
        )}
      </svg>
      {medalha.feita && brilhar && (
        <span className="medalha__brilho" style={{ clipPath: `url(#${uid}-brilho)` }} aria-hidden="true">
          <span className="medalha__reflexo" />
        </span>
      )}
    </>
  );
}
