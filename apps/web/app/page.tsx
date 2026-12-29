"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Capa } from "@/components/Capa";
import { Emblema } from "@/components/Emblema";
import { Nivel } from "@/components/Nivel";
import { semMarcas } from "@/components/TextoDestaque";
import { buscarJogos, buscarResumo, ultimoPasso } from "@/lib/api";
import { platinasNovas } from "@/lib/celebradas";
import { curva, duracao } from "@/lib/movimento";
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
  const faltam = atual ? trofeus(atual.total) - trofeus(atual.conquistados) : 0;
  const tamanho = atual && atual.nome.length > 26 ? "longo" : atual && atual.nome.length > 14 ? "medio" : undefined;
  const fita = faltam > 0 ? (faltam === 1 ? "falta 1 troféu" : `faltam ${faltam} troféus`) : "tudo conquistado";
  return (
    <div className="pagina inicio">
      <h1 className="sr-only">Início</h1>
      {erro && <p className="aviso" role="alert">{erro}</p>}

      {!jogos && !erro && <div className="palco palco--carregando" aria-busy="true"><p role="status">Lendo seus troféus na PSN. A primeira vez do dia leva até 1 minuto.</p></div>}
      {jogos && jogos.length === 0 && (
        <div className="cartao vazio">
          <h2>Nenhum jogo com troféus ainda</h2>
          <p className="discreto">Jogue algo no PS4 ou PS5 e volte aqui. A lista vem direto da sua conta PSN ({usuario?.psn_online_id}). Enquanto isso, busque qualquer jogo.</p>
          <Link href="/buscar/" className="botao">Buscar um jogo</Link>
        </div>
      )}

      {atual && (
        <section className="palco" style={estiloDoTema(atual.tema, atual.cor_base, atual.cor_destaque)} aria-labelledby="palco-titulo">
          <RotaDoPalco parar={Boolean(reduzir)} />
          <p className="palco__ola">{nome ? `${saudacao()}, ${nome}. Você parou aqui:` : "Você parou aqui:"}</p>
          <div className="palco__arte">
            {arte ? (
              // eslint-disable-next-line @next/next/no-img-element -- export estático
              <img src={arte} alt="" referrerPolicy="no-referrer" decoding="async" />
            ) : (
              <Capa src={atual.capa ?? atual.icone} cor={atual.cor_base} largura={900} className="palco__capa" carregar="eager" />
            )}
          </div>
          <h2 id="palco-titulo" className="palco__titulo" data-tamanho={tamanho}>{atual.nome}</h2>
          <span className="palco__numero">
            <strong>{atual.progresso}%</strong>
            {trofeus(atual.conquistados)} de {trofeus(atual.total)}
          </span>
          <div className="palco__passo">
            <h3>Próximo passo</h3>
            <p>{passo ? semMarcas(passo) : "Abra o guia para ver seu próximo passo."}</p>
            <Link href={`/jogo/?id=${encodeURIComponent(atual.id)}`} className="botao botao--claro">Continuar guia</Link>
          </div>
          <div className="fita" aria-hidden="true">
            <span className="fita__corre">{Array.from({ length: 16 }, (_, i) => <span key={i}>{fita}</span>)}</span>
          </div>
        </section>
      )}

      {novas.slice(0, 1).map((j) => (
        <Link key={j.id} href={`/platina/?id=${encodeURIComponent(j.id)}`} className="cartao platina-nova" style={estiloDoTema(j.tema, j.cor_base, j.cor_destaque)}>
          <Capa src={j.capa ?? j.icone} cor={j.cor_base} className="capa capa--pequena" />
          <span>
            <small className="rotulo">Platina nova</small>
            <strong>{j.nome}</strong>
          </span>
          <Emblema nivel="platina" tamanho={40} brilho />
          <span className="sr-only">Abrir a celebração</span>
        </Link>
      ))}

      {resumo && (
        <div className="inicio__progresso">
          {quaseLa.length > 0 && (
            <section className="quase" aria-labelledby="quase">
              <h2 id="quase" className="quase__titulo">Quase lá</h2>
              <ul className="quase__lista">
                {quaseLa.map((q) => (
                  <li key={q.jogo_id}>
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
                  </li>
                ))}
              </ul>
            </section>
          )}
          <Nivel resumo={resumo} />
        </div>
      )}

      {outros.length > 0 && (
        <section className="album" aria-labelledby="album">
          <div className="secao__linha">
            <h2 id="album">Seu álbum</h2>
            <Link href="/buscar/" className="link-botao">Buscar outro jogo</Link>
          </div>
          <ul className="album__grade">
            {outros.slice(0, 30).map((jogo) => {
              const platinado = jogo.conquistados.platina > 0;
              return (
                <li key={jogo.id}>
                  <Link href={`/jogo/?id=${encodeURIComponent(jogo.id)}`} className="figurinha" data-platina={platinado || undefined}>
                    <Capa src={jogo.capa ?? jogo.icone} cor={jogo.cor_base} largura={360} className="figurinha__capa" />
                    <span className="figurinha__nome">{jogo.nome}</span>
                    <span className="figurinha__dados">
                      {platinado ? "Platinado" : `${trofeus(jogo.conquistados)} de ${trofeus(jogo.total)}`}
                      {platinado && <Emblema nivel="platina" tamanho={22} decorativo />}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

// A rota da marca, desenhada à mão por trás do jogo atual. Desenha-se uma vez ao abrir.
function RotaDoPalco({ parar }: { parar: boolean }) {
  return (
    <svg className="palco__rota" viewBox="0 0 1200 620" fill="none" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <motion.path
        d="M-20 520 C 120 420 60 250 190 240 S 330 420 230 440 S 170 250 420 170 S 760 60 860 190 S 760 380 900 400 S 1120 220 1230 120"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
        initial={{ pathLength: parar ? 1 : 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: parar ? 0 : duracao.palco, ease: curva.saida }}
      />
    </svg>
  );
}
