"use client";

import { motion, useReducedMotion } from "motion/react";

import { curva, duracao } from "@/lib/movimento";

export function AnelProgresso({ porcentagem, feitos, total, tamanho = 128 }: {
  porcentagem: number;
  feitos: number;
  total: number;
  tamanho?: number;
}) {
  const reduzir = useReducedMotion();
  const raio = tamanho / 2 - 8;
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
          initial={{ pathLength: reduzir ? porcentagem / 100 : 0 }}
          animate={{ pathLength: porcentagem / 100 }}
          transition={{ duration: reduzir ? 0 : duracao.rota * 1.6, ease: curva.saida }}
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
