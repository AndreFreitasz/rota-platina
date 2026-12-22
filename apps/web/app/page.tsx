"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { buscarJogos, ultimoPasso } from "@/lib/api";
import { curva, duracao } from "@/lib/movimento";
import { primeiroNome, useSessao } from "@/lib/sessao";
import type { Jogo } from "@/lib/tipos";

function saudacao(): string {
  const hora = new Date().getHours();
  if (hora < 5) return "Boa noite";
  if (hora < 12) return "Bom dia";
  if (hora < 18) return "Boa tarde";
  return "Boa noite";
}

function trofeus(c: Jogo["total"]) {
  return c.bronze + c.prata + c.ouro + c.platina;
}

export default function Inicio() {
  const { usuario } = useSessao();
  const [jogos, setJogos] = useState<Jogo[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const reduzir = useReducedMotion();

  useEffect(() => {
    buscarJogos().then(setJogos).catch((e: Error) => setErro(e.message));
  }, []);

  const [atual, ...outros] = jogos ?? [];
  const passo = atual ? ultimoPasso(atual.id) : null;
  const nome = primeiroNome(usuario);
  return (
    <div className="pagina">
      <header className="saudacao">
        <p>{nome ? `${saudacao()}, ${nome}` : saudacao()}</p>
        <h1>Jogando agora</h1>
      </header>
      {erro && <p className="aviso" role="alert">{erro}</p>}
      {!jogos && !erro && <div className="cartao cartao--carregando" aria-busy="true" aria-label="Carregando seus jogos" />}
      {jogos && jogos.length === 0 && (
        <div className="cartao vazio">
          <h2>Nenhum jogo com troféus ainda</h2>
          <p className="discreto">Jogue algo no PS4 ou PS5 e volte aqui. A lista vem direto da sua conta PSN ({usuario?.psn_online_id}).</p>
        </div>
      )}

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
            <p>{passo ?? "Abra o guia para ver seu próximo passo."}</p>
          </div>
          <span className="botao botao--claro">Continuar guia</span>
        </Link>
      )}

      {outros.length > 0 && (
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
      )}
    </div>
  );
}
