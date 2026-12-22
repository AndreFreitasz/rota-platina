"use client";

import { motion, useReducedMotion } from "motion/react";
import { useId } from "react";

import { curva, duracao, escalonamento } from "@/lib/movimento";
import { metalDoTier, nomeDoTier } from "@/lib/perfil";
import type { NivelPSN as DadosNivelPSN, Nivel } from "@/lib/tipos";

import { Emblema } from "./Emblema";
import { useNaTela } from "./useNaTela";

const TIPOS: { nivel: Nivel; rotulo: string }[] = [
  { nivel: "platina", rotulo: "platinas" },
  { nivel: "ouro", rotulo: "ouros" },
  { nivel: "prata", rotulo: "pratas" },
  { nivel: "bronze", rotulo: "bronzes" },
];

// Onde cada cor começa e termina no console.
const FAIXAS = {
  bronze: "o bronze vai até o nível 299",
  prata: "a prata vai do nível 300 ao 599",
  ouro: "o ouro vai do nível 600 ao 998",
  platina: "o topo da PSN",
} as const;

// O nível de troféus da PSN, como no console: número grande na cor da faixa (bronze, prata, ouro,
// platina), o anel até o próximo nível e a contagem por tipo.
// Movimento (quando o cartão aparece na tela, uma vez): o anel corre até o próximo nível e, em seguida,
// os degraus já vencidos acendem da esquerda para a direita (receita "Rota avançando", até 8 escalonados).
export function NivelPSN({ psn, demonstracao = false }: { psn: DadosNivelPSN; demonstracao?: boolean }) {
  const reduzir = useReducedMotion();
  const [ref, visto] = useNaTela<HTMLElement>();
  const uid = useId().replace(/:/g, "");
  const tier = Math.min(10, Math.max(1, Math.round(psn.tier) || 1));
  const metal = metalDoTier(tier);
  const progresso = Math.min(100, Math.max(0, Math.round(psn.progresso)));
  const total = psn.trofeus.bronze + psn.trofeus.prata + psn.trofeus.ouro + psn.trofeus.platina;
  const r = 52;
  const maximo = psn.nivel >= 999; // o topo da PSN: não existe nível 1000
  return (
    <section ref={ref} className="cartao psn" data-metal={metal} aria-labelledby="psn-titulo">
      <header className="psn__cabeca">
        <h2 id="psn-titulo">Nível PSN</h2>
        <span className="selo selo--metal">{nomeDoTier(tier)}</span>
        {demonstracao && <span className="selo">Exemplo</span>}
      </header>

      <div className="psn__corpo">
        <div className="psn__anel" role="img" aria-label={maximo ? `Nível ${psn.nivel} na PSN, o máximo` : `Nível ${psn.nivel} na PSN, ${progresso}% até o nível ${psn.nivel + 1}`}>
          <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
            <defs>
              <linearGradient id={`${uid}-g`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" style={{ stopColor: "var(--m3)" }} />
                <stop offset="0.5" style={{ stopColor: "var(--m2)" }} />
                <stop offset="1" style={{ stopColor: "var(--m1)" }} />
              </linearGradient>
            </defs>
            <circle cx="60" cy="60" r={r} fill="none" className="psn__trilho" strokeWidth="9" />
            <motion.circle
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke={`url(#${uid}-g)`}
              strokeWidth="9"
              strokeLinecap="round"
              transform="rotate(-90 60 60)"
              initial={{ pathLength: maximo ? 1 : reduzir ? progresso / 100 : 0 }}
              animate={{ pathLength: maximo ? 1 : reduzir || visto ? progresso / 100 : 0 }}
              transition={{ delay: reduzir ? 0 : duracao.transicao, duration: reduzir ? 0 : duracao.rota * 1.6, ease: curva.saida }}
            />
          </svg>
          <span className="psn__numero" aria-hidden="true">
            <strong>{psn.nivel}</strong>
            <small>nível</small>
          </span>
        </div>

        <div className="psn__faixa">
          <ol className="psn__faixas" aria-label={`Faixa ${tier} de 10`}>
            {Array.from({ length: 10 }, (_, i) => {
              const estado = i + 1 < tier ? "feito" : i + 1 === tier ? "atual" : null;
              return (
                <li key={i} data-metal={metalDoTier(i + 1)} className={estado ? `psn__degrau psn__degrau--${estado}` : "psn__degrau"}>
                  {estado && (
                    // O trilho é o próprio degrau; a cor corre por cima, da esquerda (só scaleX).
                    <motion.span
                      className="psn__degrau-cor"
                      initial={{ scaleX: reduzir ? 1 : 0 }}
                      animate={{ scaleX: reduzir || visto ? 1 : 0 }}
                      transition={{
                        delay: reduzir ? 0 : duracao.transicao + duracao.rota * 0.5 + Math.min(i, 7) * escalonamento,
                        duration: reduzir ? 0 : duracao.rota * 1.4,
                        ease: curva.saida,
                      }}
                    />
                  )}
                </li>
              );
            })}
          </ol>
          {maximo ? (
            <p className="psn__falta">
              <strong>Nível máximo</strong> da PSN
            </p>
          ) : (
            <p className="psn__falta">
              <strong>{progresso}%</strong> até o nível {psn.nivel + 1}
            </p>
          )}
          <p className="discreto">
            Faixa {tier} de 10 · {FAIXAS[metal]}
          </p>
        </div>
      </div>

      <ul className="psn__tipos" aria-label={`${total.toLocaleString("pt-BR")} troféus na PSN`}>
        {TIPOS.map((t) => (
          <li key={t.nivel} data-nivel={t.nivel}>
            <Emblema nivel={t.nivel} tamanho={22} decorativo />
            <strong>{psn.trofeus[t.nivel].toLocaleString("pt-BR")}</strong>
            <span>{t.rotulo}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
