"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Capa } from "@/components/Capa";
import { Emblema } from "@/components/Emblema";
import { Nivel } from "@/components/Nivel";
import { buscarJogos, buscarResumo, ultimoPasso } from "@/lib/api";
import { platinasNovas } from "@/lib/celebradas";
import { curva, duracao, escalonamento } from "@/lib/movimento";
import { primeiroNome, useSessao } from "@/lib/sessao";
import { estiloDoTema, imagemPSN } from "@/lib/temas";
import type { Jogo, Resumo } from "@/lib/tipos";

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
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [novas, setNovas] = useState<Jogo[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const reduzir = useReducedMotion();

  useEffect(() => {
    buscarJogos()
      .then((lista) => {
        setJogos(lista);
        const platinados = lista.filter((j) => j.conquistados.platina > 0);
        const ids = new Set(platinasNovas(platinados.map((j) => j.id)));
        setNovas(platinados.filter((j) => ids.has(j.id)));
      })
      .catch((e: Error) => setErro(e.message));
    buscarResumo().then(setResumo).catch(() => undefined);
  }, []);

  const [atual, ...outros] = jogos ?? [];
  const passo = atual ? ultimoPasso(atual.id) : null;
  const nome = primeiroNome(usuario);
  const arte = imagemPSN(atual?.fundo ?? atual?.capa, 1200);
  // O Quase lá não repete o jogo que já está no Jogando agora.
  const quaseLa = resumo?.quase_la.filter((q) => q.jogo_id !== atual?.id) ?? [];
  return (
    <div className="pagina">
      <header className="saudacao">
        <p>{nome ? `${saudacao()}, ${nome}` : saudacao()}</p>
        <h1>Jogando agora</h1>
      </header>
      {erro && <p className="aviso" role="alert">{erro}</p>}

      {novas.slice(0, 1).map((j) => (
        <motion.div
          key={j.id}
          initial={reduzir ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: duracao.transicao, ease: curva.saida }}
        >
          <Link href={`/platina/?id=${encodeURIComponent(j.id)}`} className="cartao platina-nova" style={estiloDoTema(j.tema, j.cor_base, j.cor_destaque)}>
            <Capa src={j.capa ?? j.icone} cor={j.cor_base} className="capa capa--pequena" />
            <span>
              <small className="rotulo">Platina nova</small>
              <strong>{j.nome}</strong>
            </span>
            <Emblema nivel="platina" tamanho={32} brilho />
            <span className="sr-only">Abrir a celebração</span>
          </Link>
        </motion.div>
      ))}

      {!jogos && !erro && <div className="cartao cartao--carregando" aria-busy="true" aria-label="Carregando seus jogos" />}
      {jogos && jogos.length === 0 && (
        <div className="cartao vazio">
          <h2>Nenhum jogo com troféus ainda</h2>
          <p className="discreto">Jogue algo no PS4 ou PS5 e volte aqui. A lista vem direto da sua conta PSN ({usuario?.psn_online_id}). Enquanto isso, busque qualquer jogo.</p>
          <Link href="/buscar/" className="botao">Buscar um jogo</Link>
        </div>
      )}

      {atual && (
        <Link
          href={`/jogo/?id=${encodeURIComponent(atual.id)}`}
          className={arte ? "cartao jogo-atual jogo-atual--arte" : "cartao jogo-atual"}
          style={estiloDoTema(atual.tema, atual.cor_base, atual.cor_destaque)}
        >
          {arte && (
            <motion.img
              className="jogo-atual__arte"
              src={arte}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              decoding="async"
              initial={reduzir ? false : { opacity: 0, scale: 1.06 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: reduzir ? 0 : duracao.arte, ease: curva.saida }}
            />
          )}
          <div className="jogo-atual__topo">
            <Capa src={atual.capa ?? atual.icone} cor={atual.cor_base} carregar="eager" />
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
              transition={{ delay: reduzir ? 0 : duracao.transicao, duration: reduzir ? 0 : duracao.rota * 1.4, ease: curva.saida }}
            />
          </span>
          <div>
            <small className="rotulo">Próximo passo</small>
            <p>{passo ?? "Abra o guia para ver seu próximo passo."}</p>
          </div>
          <span className="botao botao--claro">Continuar guia</span>
        </Link>
      )}

      {resumo && (
        <div className="inicio__progresso">
          {quaseLa.length > 0 && (
            <section className="cartao quase" aria-labelledby="quase">
              <h2 id="quase" className="quase__titulo">Quase lá</h2>
              <ul className="quase__lista">
                {quaseLa.map((q, i) => (
                  <motion.li
                    key={q.jogo_id}
                    initial={reduzir ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: reduzir ? 0 : Math.min(i, 7) * escalonamento, duration: duracao.transicao, ease: curva.saida }}
                  >
                    <Link href={`/jogo/?id=${encodeURIComponent(q.jogo_id)}`} className="quase__item">
                      <Capa src={q.capa} className="capa capa--pequena" />
                      <span>
                        <strong className="quase__nome">{q.nome}</strong>
                        <span className="quase__falta">
                          {q.faltam === 1 ? "Falta 1 troféu" : `Faltam ${q.faltam} troféus`} para a platina
                        </span>
                        <span className="barra" aria-hidden="true">
                          <span className="barra__preenchida" style={{ transform: `scaleX(${q.progresso / 100})` }} />
                        </span>
                      </span>
                      <span className="quase__pct">{q.progresso}%</span>
                    </Link>
                  </motion.li>
                ))}
              </ul>
            </section>
          )}
          <Nivel resumo={resumo} />
        </div>
      )}

      {outros.length > 0 && (
        <section aria-labelledby="trocar">
          <div className="secao__linha">
            <h2 id="trocar" className="secao">Trocar de jogo</h2>
            <Link href="/buscar/" className="link-botao">Buscar outro</Link>
          </div>
          <ul className="lista">
            {outros.slice(0, 30).map((jogo) => (
              <li key={jogo.id}>
                <Link href={`/jogo/?id=${encodeURIComponent(jogo.id)}`} className="lista__item">
                  <Capa src={jogo.capa ?? jogo.icone} cor={jogo.cor_base} largura={120} className="capa capa--mini" />
                  <span>
                    <strong>{jogo.nome}</strong>
                    <span className="discreto">
                      {jogo.conquistados.platina > 0 ? "Platinado" : jogo.guia_completo ? "Guia completo" : "Guia geral da IA"} · {trofeus(jogo.conquistados)} de {trofeus(jogo.total)}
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
