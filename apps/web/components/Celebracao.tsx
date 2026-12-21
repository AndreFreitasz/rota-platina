"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";

import { curva, duracao, molaPlatina } from "@/lib/movimento";

import { Emblema } from "./Emblema";

// O momento da platina. Sequência (segundos):
// 0.00 fundo azul acende · 0.15 diamante gira e cresce · 0.40 raios aparecem
// 0.60 nome da platina sobe · 0.90 números entram um a um · 1.40 conquista de franquia
export function Celebracao({
  platina,
  jogo,
  horas,
  posicao,
  conquista,
}: {
  platina: string;
  jogo: string;
  horas: number;
  posicao: number;
  conquista?: string;
}) {
  const reduzir = useReducedMotion();
  const em = (atraso: number) => ({ delay: reduzir ? 0 : atraso, duration: reduzir ? 0 : duracao.transicao * 1.6, ease: curva.saida });
  const subir = reduzir ? false : { opacity: 0, y: 16 };

  return (
    <div className="celebracao">
      <motion.div className="celebracao__fundo" initial={reduzir ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={em(0)} aria-hidden="true" />
      <motion.div className="celebracao__raios" initial={reduzir ? false : { opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={em(0.4)} aria-hidden="true" />

      <motion.div
        className="celebracao__diamante"
        initial={reduzir ? false : { scale: 0.4, rotate: -45, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={reduzir ? { duration: 0 } : { ...molaPlatina, delay: 0.15 }}
      >
        <Emblema nivel="platina" tamanho={168} brilho />
      </motion.div>

      <motion.div className="celebracao__titulo" initial={subir} animate={{ opacity: 1, y: 0 }} transition={em(0.6)}>
        <span>Platina</span>
        <h1 className="brilho-platina">{platina}</h1>
        <p>{jogo}</p>
      </motion.div>

      <ul className="celebracao__numeros">
        {[
          ["100%", "dos troféus"],
          [`${horas} h`, "até platinar"],
          [`${posicao}ª`, "platina sua"],
        ].map(([valor, rotulo], i) => (
          <motion.li key={rotulo} initial={subir} animate={{ opacity: 1, y: 0 }} transition={em(0.9 + i * 0.08)}>
            <strong>{valor}</strong>
            <span>{rotulo}</span>
          </motion.li>
        ))}
      </ul>

      {conquista && (
        <motion.p className="celebracao__conquista" initial={subir} animate={{ opacity: 1, y: 0 }} transition={em(1.4)}>
          <small>Conquista desbloqueada</small>
          {conquista}
        </motion.p>
      )}

      <div className="celebracao__acoes">
        <Link href="/perfil/" className="botao botao--claro">
          Ver na minha estante
        </Link>
      </div>
    </div>
  );
}
