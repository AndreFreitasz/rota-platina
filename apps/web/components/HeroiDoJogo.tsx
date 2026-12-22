"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { curva, duracao, sequenciaHeroi } from "@/lib/movimento";
import { imagemPSN } from "@/lib/temas";
import type { Jogo, MetaJogo } from "@/lib/tipos";

import { AnelProgresso } from "./AnelProgresso";
import { Icone } from "./Icones";

// Capa e anel sobem 12 px, um de cada vez, quando chega a vez deles (só transform e opacidade).
// Com movimento reduzido já nascem no lugar.
function subir(reduzir: boolean, pronto: boolean, atraso: number) {
  return {
    initial: reduzir ? (false as const) : { opacity: 0, y: 12 },
    animate: reduzir || pronto ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 },
    transition: { delay: reduzir ? 0 : atraso, duration: reduzir ? 0 : duracao.transicao, ease: curva.saida },
  };
}

// Capa em destaque, como uma caixa de jogo: respeita a proporção da arte (retrato ou quadrada).
// Sem capa (ou se falhar), uma capa genérica com a inicial do jogo nas cores e na fonte do tema.
function CapaCaixa({ src, nome, entrada }: { src?: string | null; nome: string; entrada: ReturnType<typeof subir> }) {
  const [proporcao, setProporcao] = useState<number | null>(null);
  const [falhou, setFalhou] = useState<string | null>(null);
  const url = imagemPSN(src, 520);
  const usar = url && falhou !== url ? url : null;
  return (
    <motion.span
      className={usar ? "heroi__capa" : "heroi__capa heroi__capa--generica"}
      style={proporcao ? ({ "--proporcao": proporcao } as React.CSSProperties) : undefined}
      aria-hidden="true"
      {...entrada}
    >
      {usar ? (
        // eslint-disable-next-line @next/next/no-img-element -- export estático
        <img
          src={usar}
          alt=""
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={(e) => {
            const { naturalWidth: l, naturalHeight: a } = e.currentTarget;
            if (l && a) setProporcao(Math.min(1.25, Math.max(0.66, l / a)));
          }}
          onError={() => setFalhou(usar)}
        />
      ) : (
        <span className="tema-titulo">{(nome.trim()[0] ?? "").toUpperCase()}</span>
      )}
    </motion.span>
  );
}

// Topo imersivo do guia: a arte do jogo ocupa quase a tela toda, com a capa em destaque, o nome
// na fonte do tema e o progresso por cima, sobre um véu que garante o contraste.
export function HeroiDoJogo({
  jogo,
  meta,
  feitos,
  total,
  foraDaBiblioteca = false,
}: {
  jogo: Jogo;
  meta: MetaJogo | null;
  feitos: number;
  total: number;
  foraDaBiblioteca?: boolean;
}) {
  const reduzir = useReducedMotion();
  const fonte = imagemPSN(meta?.fundo ?? meta?.capa, 1600);
  const [falhou, setFalhou] = useState<string | null>(null);
  const arte = fonte && falhou !== fonte ? fonte : null;
  const [carregada, setCarregada] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (img.current?.complete && img.current.naturalWidth) setCarregada(true);
  }, [arte]);

  // Capa e anel esperam a arte assentar. Se a arte falhar ou demorar, sobem sem ela.
  const [esgotou, setEsgotou] = useState(false);
  useEffect(() => {
    if (reduzir || !arte || carregada) return;
    const limite = setTimeout(() => setEsgotou(true), duracao.esperaArte * 1000);
    return () => clearTimeout(limite);
  }, [reduzir, arte, carregada]);
  const pronto = Boolean(reduzir) || !arte || carregada || esgotou;
  // O relógio da sequência fica fixo na hora em que ela começa (a arte chegar depois não muda nada).
  const [inicio, setInicio] = useState<number | null>(null);
  if (pronto && inicio === null) setInicio(arte && carregada ? sequenciaHeroi.capa : 0);
  const passo = sequenciaHeroi.anel - sequenciaHeroi.capa;
  const atrasoCapa = inicio ?? 0;
  const atrasoAnel = atrasoCapa + passo;

  // Parallax leve: a arte desce mais devagar que a página (só transform; sem Layout por quadro).
  // Desligado com movimento reduzido.
  const { scrollY } = useScroll();
  const deslocamento = useTransform(scrollY, [0, 900], [0, 160]);

  const tamanho = jogo.nome.length > 30 ? "longo" : jogo.nome.length > 16 ? "medio" : undefined;
  const capa = meta?.capa ?? jogo.capa ?? jogo.icone;

  return (
    <header className="heroi" data-arte={arte ? "sim" : "nao"}>
      <div className="heroi__palco" aria-hidden="true">
        <div className="heroi__quadro">
          {arte && (
            <motion.img
              ref={img}
              className="heroi__arte"
              src={arte}
              alt=""
              referrerPolicy="no-referrer"
              decoding="async"
              onLoad={() => setCarregada(true)}
              onError={() => setFalhou(arte)}
              // A arte é grande e anda a cada quadro da rolagem: camada própria (will-change) para o
              // navegador só recompor, sem repintar. Com movimento reduzido não há parallax nem camada.
              style={reduzir ? undefined : { y: deslocamento, willChange: "transform" }}
              // Arte assentando: começa no onLoad, para não surgir no meio da animação.
              initial={reduzir ? false : { opacity: 0, scale: 1.06 }}
              animate={reduzir || carregada ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 1.06 }}
              transition={{ duration: reduzir ? 0 : duracao.arte, ease: curva.saida }}
            />
          )}
          <div className="heroi__veu" />
        </div>
      </div>

      <div className="heroi__corpo">
        {/* Depois que a arte assenta, a capa e o anel sobem, um de cada vez (sequenciaHeroi). */}
        <div className="heroi__objetos">
          <CapaCaixa src={capa} nome={jogo.nome} entrada={subir(Boolean(reduzir), pronto, atrasoCapa)} />
          {!foraDaBiblioteca && (
            <motion.div className="heroi__anel" {...subir(Boolean(reduzir), pronto, atrasoAnel)}>
              <AnelProgresso porcentagem={jogo.progresso} feitos={feitos} total={total} tamanho={116} esperar={!pronto} atraso={atrasoAnel} />
            </motion.div>
          )}
        </div>
        <div className="heroi__texto">
          <div className="heroi__selos">
            <span className={jogo.guia_completo ? "selo selo--platina heroi__selo" : "selo heroi__selo"}>{jogo.guia_completo ? "Guia completo" : "Guia geral da IA"}</span>
            {foraDaBiblioteca && <span className="selo heroi__selo">Fora da sua biblioteca</span>}
          </div>
          <h1 className="tema-titulo heroi__titulo" data-tamanho={tamanho}>
            {jogo.nome}
          </h1>
          <ul className="heroi__fatos">
            <li>
              <Icone nome="trofeu" tamanho={16} />
              {foraDaBiblioteca ? (
                <span>
                  <strong>{total}</strong> troféus
                </span>
              ) : (
                <span>
                  <strong>{feitos}</strong> de {total} troféus
                </span>
              )}
            </li>
            {!foraDaBiblioteca && jogo.horas ? (
              <li>
                <Icone nome="relogio" tamanho={16} />
                <span>
                  <strong>{Math.round(jogo.horas)}</strong> h<span className="sr-only"> jogadas</span>
                </span>
              </li>
            ) : null}
            {jogo.plataforma && (
              <li>
                <Icone nome="controle" tamanho={16} />
                <span>{jogo.plataforma}</span>
              </li>
            )}
          </ul>
        </div>
      </div>
    </header>
  );
}
