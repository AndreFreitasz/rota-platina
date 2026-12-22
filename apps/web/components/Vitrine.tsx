"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";

import { curva, duracao, escalonamento, mola } from "@/lib/movimento";
import { mesAno, montarVitrine } from "@/lib/perfil";
import { estiloDoTema, imagemPSN } from "@/lib/temas";
import type { Platina } from "@/lib/tipos";

import { Icone } from "./Icones";
import { TrofeuDoJogo } from "./TrofeuDoJogo";

// Até 3 platinas em destaque no topo do perfil, cada uma com a arte, as cores e a fonte do jogo.
export function Vitrine({ platinas, ids, aoEscolher }: { platinas: Platina[] | null; ids?: string[] | null; aoEscolher: () => void }) {
  const reduzir = useReducedMotion();
  if (platinas === null) {
    return (
      <section className="vitrine" aria-label="Vitrine" aria-busy="true">
        <ol className="vitrine__lista">
          {[0, 1, 2].map((i) => (
            <li key={i} className="vitrine__vaga cartao--carregando" />
          ))}
        </ol>
      </section>
    );
  }
  if (platinas.length === 0) return null;
  const { itens, automatica } = montarVitrine(ids, platinas);
  return (
    <section className="vitrine" aria-labelledby="vitrine-titulo">
      <div className="secao__linha">
        <h2 id="vitrine-titulo" className="secao">
          Vitrine
          {automatica && <span className="vitrine__nota">As mais recentes</span>}
        </h2>
        <button type="button" className="link-botao vitrine__escolher" onClick={aoEscolher}>
          <Icone nome="lapis" tamanho={16} />
          {automatica ? "Escolher as 3" : "Trocar"}
        </button>
      </div>
      <ol className="vitrine__lista">
        {itens.map((p, i) => {
          const arte = imagemPSN(p.meta.fundo ?? p.meta.capa, 720);
          return (
            <motion.li
              key={p.jogo_id}
              initial={reduzir ? false : { opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: reduzir ? 0 : i * escalonamento, duration: duracao.transicao, ease: curva.saida }}
            >
              <motion.div className="vitrine__mola" whileHover={reduzir ? undefined : { y: -3 }} transition={mola}>
                <Link
                  href={`/platina/?id=${encodeURIComponent(p.jogo_id)}`}
                  className="vitrine__item"
                  style={estiloDoTema(p.meta.tema, p.meta.cor_base, p.meta.cor_destaque)}
                  aria-label={`${p.nome}, platina em destaque: ver a celebração`}
                >
                  <span className="vitrine__arte" aria-hidden="true">
                    {/* eslint-disable-next-line @next/next/no-img-element -- export estático */}
                    {arte && <img src={arte} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />}
                  </span>
                  <TrofeuDoJogo nome={p.nome} meta={p.meta} />
                  <span className="vitrine__texto">
                    <strong className="tema-titulo">{p.nome}</strong>
                    <span>
                      {mesAno(p.data)}
                      {p.horas ? ` · ${Math.round(p.horas)} h` : ""}
                    </span>
                  </span>
                </Link>
              </motion.div>
            </motion.li>
          );
        })}
      </ol>
    </section>
  );
}
