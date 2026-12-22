"use client";

import { motion, useReducedMotion } from "motion/react";

import { curva, duracao, escalonamento } from "@/lib/movimento";
import type { LinhaHoras } from "@/lib/perfil";

import { Capa } from "./Capa";
import { Emblema } from "./Emblema";
import { useNaTela } from "./useNaTela";

const COR_HEX = /^#[0-9a-f]{6}$/i;

// Horas por jogo como ranking: posição, capa, nome, horas e o selo de platinado.
// A barra vem na cor do jogo; sem cor, azul da platina (platinado) ou prata (ainda na rota).
export function RankingHoras({ linhas }: { linhas: LinhaHoras[] }) {
  const reduzir = useReducedMotion();
  // O ranking fica no fim do perfil: as barras só correm quando ele aparece na tela (uma vez).
  const [ref, visto] = useNaTela<HTMLOListElement>();
  const maximo = Math.max(1, ...linhas.map((l) => l.horas));
  return (
    <ol ref={ref} className="ranking" style={{ "--linhas": Math.ceil(linhas.length / 2) } as React.CSSProperties}>
      {linhas.map((l, i) => {
        const valor = l.horas / maximo;
        const cor = l.cor && COR_HEX.test(l.cor) ? l.cor : null;
        return (
          <li
            key={l.jogo_id}
            className={i === 0 ? "ranking__item ranking__item--primeiro" : "ranking__item"}
            data-platinado={l.platinado || undefined}
            style={cor ? ({ "--cor-jogo": cor } as React.CSSProperties) : undefined}
          >
            <span className="ranking__pos" aria-hidden="true">
              {i + 1}
            </span>
            <Capa src={l.capa} largura={120} cor={cor} className="capa ranking__capa" />
            <span className="ranking__info">
              <span className="ranking__linha">
                <strong className="ranking__nome">{l.nome}</strong>
                <span className="ranking__horas">
                  <strong>{l.horas.toLocaleString("pt-BR")}</strong> h
                </span>
              </span>
              <span className="ranking__barra barra" aria-hidden="true">
                {/* Rota avançando: cada barra corre até o seu valor, escalonada (até 8; as outras vão com a 8ª). */}
                <motion.span
                  className="barra__preenchida"
                  style={{ transformOrigin: "left center" }}
                  initial={{ scaleX: reduzir ? valor : 0 }}
                  animate={{ scaleX: reduzir || visto ? valor : 0 }}
                  transition={{ delay: reduzir ? 0 : Math.min(i, 7) * escalonamento, duration: reduzir ? 0 : duracao.rota * 1.4, ease: curva.saida }}
                />
              </span>
              <span className="ranking__meta">
                {l.platinado ? (
                  <span className="ranking__platinado">
                    <Emblema nivel="platina" tamanho={14} decorativo />
                    Platinado
                  </span>
                ) : (
                  <span>{Math.round(l.progresso)}% dos troféus</span>
                )}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
