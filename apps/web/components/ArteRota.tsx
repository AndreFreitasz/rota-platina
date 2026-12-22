"use client";

import { motion, useReducedMotion } from "motion/react";

import { curva, duracao } from "@/lib/movimento";
import type { Nivel } from "@/lib/tipos";

import { Emblema } from "./Emblema";

// A rota da marca em tamanho grande: bronze, prata, ouro e o diamante da platina.
// "acesas" diz até onde a pessoa já chegou (1 = começou, 4 = rota completa).
type Desenho = { largura: number; altura: number; pontos: [number, number][]; curvas: string[]; tamanhos: number[] };

const DESENHOS: Record<"alta" | "baixa", Desenho> = {
  alta: {
    largura: 520,
    altura: 640,
    pontos: [[78, 560], [196, 404], [318, 300], [438, 128]],
    curvas: ["C 120 498 150 440", "C 240 368 276 332", "C 384 252 420 196"],
    tamanhos: [44, 48, 52, 96],
  },
  baixa: {
    largura: 360,
    altura: 132,
    pontos: [[30, 96], [126, 64], [224, 76], [322, 44]],
    curvas: ["C 66 82 96 64", "C 160 62 192 80", "C 262 72 292 52"],
    tamanhos: [26, 28, 30, 52],
  },
};

const NIVEIS: Nivel[] = ["bronze", "prata", "ouro", "platina"];

function caminho(d: Desenho, ate: number) {
  const [x0, y0] = d.pontos[0];
  let saida = `M ${x0} ${y0}`;
  for (let i = 1; i <= ate; i++) saida += ` ${d.curvas[i - 1]} ${d.pontos[i][0]} ${d.pontos[i][1]}`;
  return saida;
}

function Variante({ tipo, acesas }: { tipo: "alta" | "baixa"; acesas: number }) {
  const d = DESENHOS[tipo];
  const reduzir = useReducedMotion();
  const trechos = Math.max(acesas - 1, 0);
  const tempo = duracao.rota * 1.8;

  return (
    <div className={`arte-rota arte-rota--${tipo}`} style={{ aspectRatio: `${d.largura} / ${d.altura}` }} aria-hidden="true">
      <svg viewBox={`0 0 ${d.largura} ${d.altura}`} width="100%" height="100%">
        <defs>
          <linearGradient id={`rota-${tipo}`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#C9835A" />
            <stop offset="0.4" stopColor="#BFC5CE" />
            <stop offset="0.7" stopColor="#E8B84A" />
            <stop offset="1" stopColor="#8EC2FF" />
          </linearGradient>
        </defs>
        <path d={caminho(d, 3)} fill="none" stroke="#262A34" strokeWidth={tipo === "alta" ? 3 : 2} strokeLinecap="round" strokeDasharray="1 9" />
        {trechos > 0 && (
          <motion.path
            d={caminho(d, trechos)}
            fill="none"
            stroke={`url(#rota-${tipo})`}
            strokeWidth={tipo === "alta" ? 3 : 2}
            strokeLinecap="round"
            initial={{ pathLength: reduzir ? 1 : 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: reduzir ? 0 : tempo, ease: curva.saida }}
          />
        )}
      </svg>
      {d.pontos.map(([x, y], i) => {
        const acesa = i < acesas;
        const proxima = i === acesas;
        return (
          <span
            key={NIVEIS[i]}
            className={`arte-rota__parada${acesa ? " arte-rota__parada--acesa" : ""}${proxima ? " arte-rota__parada--proxima" : ""}`}
            style={{ left: `${(x / d.largura) * 100}%`, top: `${(y / d.altura) * 100}%` }}
          >
            <motion.span
              initial={reduzir || !acesa ? false : { opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: trechos ? (i / trechos) * tempo * 0.9 : 0, type: "spring", stiffness: 260, damping: 18 }}
            >
              <Emblema nivel={NIVEIS[i]} tamanho={d.tamanhos[i]} brilho={acesa && i === 3} decorativo />
            </motion.span>
          </span>
        );
      })}
    </div>
  );
}

export function ArteRota({ acesas }: { acesas: number }) {
  return (
    <>
      <Variante tipo="alta" acesas={acesas} />
      <Variante tipo="baixa" acesas={acesas} />
    </>
  );
}
