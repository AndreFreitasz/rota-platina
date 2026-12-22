"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";

import { curva, duracao } from "@/lib/movimento";

// "esperar" segura o anel vazio até a vez dele (ex.: o topo do guia espera a arte assentar);
// "atraso" vale só para a entrada. Depois, o anel acompanha o progresso na hora.
export function AnelProgresso({
  porcentagem,
  feitos,
  total,
  tamanho = 128,
  atraso = 0,
  esperar = false,
}: {
  porcentagem: number;
  feitos: number;
  total: number;
  tamanho?: number;
  atraso?: number;
  esperar?: boolean;
}) {
  const reduzir = useReducedMotion();
  const [entrou, setEntrou] = useState(false);
  const raio = tamanho / 2 - 8;
  const alvo = porcentagem / 100;
  return (
    <div className="anel" style={{ width: tamanho, height: tamanho }} role="img" aria-label={`${porcentagem}% da platina, ${feitos} de ${total} troféus`}>
      <svg width={tamanho} height={tamanho} viewBox={`0 0 ${tamanho} ${tamanho}`} aria-hidden="true">
        <defs>
          <linearGradient id="anel-platina" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#F2F8FF" />
            <stop offset=".5" stopColor="#5E9BFF" />
            <stop offset="1" stopColor="#CFE5FF" />
          </linearGradient>
        </defs>
        <circle cx={tamanho / 2} cy={tamanho / 2} r={raio} fill="none" stroke="var(--elevado)" strokeWidth="10" />
        <motion.circle
          cx={tamanho / 2}
          cy={tamanho / 2}
          r={raio}
          fill="none"
          stroke="url(#anel-platina)"
          strokeWidth="10"
          strokeLinecap="round"
          transform={`rotate(-90 ${tamanho / 2} ${tamanho / 2})`}
          initial={{ pathLength: reduzir ? alvo : 0 }}
          animate={{ pathLength: reduzir || !esperar ? alvo : 0 }}
          transition={{ delay: reduzir || entrou ? 0 : atraso, duration: reduzir ? 0 : duracao.rota * 1.6, ease: curva.saida }}
          onAnimationComplete={() => !esperar && setEntrou(true)}
        />
      </svg>
      <div className="anel__texto">
        <strong>{porcentagem}%</strong>
        <span>
          {feitos} de {total}
        </span>
      </div>
    </div>
  );
}
