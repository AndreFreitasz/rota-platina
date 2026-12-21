"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { buscarJogos } from "@/lib/api";
import { jogosExemplo, passosExemplo } from "@/lib/exemplo";
import { curva, duracao } from "@/lib/movimento";
import type { Jogo } from "@/lib/tipos";

function trofeus(c: Jogo["total"]) {
  return c.bronze + c.prata + c.ouro + c.platina;
}

export default function Inicio() {
  const [jogos, setJogos] = useState<Jogo[]>(jogosExemplo);
  const [erro, setErro] = useState<string | null>(null);
  const reduzir = useReducedMotion();

  useEffect(() => {
    buscarJogos("AndreTeste").then(setJogos).catch((e: Error) => setErro(e.message));
  }, []);

  const [atual, ...outros] = jogos;
  return (
    <div className="pagina">
      <header className="saudacao">
        <p>Boa noite, André</p>
        <h1>Jogando agora</h1>
      </header>
      {erro && <p className="aviso" role="alert">{erro}</p>}

      {atual && (
        <Link href={`/jogo/?id=${atual.id}`} className="cartao jogo-atual">
          <div className="jogo-atual__topo">
            <div className="capa" aria-hidden="true" />
            <div>
              <h2>{atual.nome}</h2>
              <span className={atual.guia_completo ? "selo selo--platina" : "selo"}>{atual.guia_completo ? "Guia completo" : "Guia geral da IA"}</span>
              <p className="discreto">
                {trofeus(atual.conquistados)} de {trofeus(atual.total)} troféus · {atual.progresso}%
              </p>
            </div>
          </div>
          <span className="rota" aria-hidden="true">
            <motion.span
              className="rota__preenchida"
              initial={{ scaleX: reduzir ? atual.progresso / 100 : 0 }}
              animate={{ scaleX: atual.progresso / 100 }}
              transition={{ duration: reduzir ? 0 : duracao.rota * 1.4, ease: curva.saida }}
            />
          </span>
          <div>
            <small className="rotulo">Próximo passo</small>
            <p>{passosExemplo[0].titulo}</p>
          </div>
          <span className="botao botao--claro">Continuar guia</span>
        </Link>
      )}

      <section aria-labelledby="trocar">
        <h2 id="trocar" className="secao">Trocar de jogo</h2>
        <ul className="lista">
          {outros.map((jogo) => (
            <li key={jogo.id}>
              <Link href={`/jogo/?id=${jogo.id}`} className="lista__item">
                <span>
                  <strong>{jogo.nome}</strong>
                  <span className="discreto">
                    {jogo.guia_completo ? "Guia completo" : "Guia geral da IA"} · {trofeus(jogo.conquistados)} de {trofeus(jogo.total)}
                  </span>
                </span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
