"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";

import { curva, duracao, escalonamento } from "@/lib/movimento";
import type { EtapaRoteiro, ResumoRoteiro } from "@/lib/tipos";

import { Capa } from "./Capa";
import { Emblema } from "./Emblema";

export function Roteiro({ resumo, etapas }: { resumo: ResumoRoteiro; etapas: EtapaRoteiro[] }) {
  const [aberta, setAberta] = useState<number | null>(1);
  const reduzir = useReducedMotion();

  return (
    <section className="roteiro" aria-labelledby="titulo-roteiro">
      <header className="roteiro__topo">
        <h2 id="titulo-roteiro">Roteiro da platina</h2>
        <p>{etapas.length} etapas. Cada uma diz o que fazer e quais troféus vêm junto.</p>
      </header>

      <dl className="roteiro__resumo">
        <div><dt>Dificuldade</dt><dd>{resumo.dificuldade}<small>/10</small></dd></div>
        <div><dt>Tempo estimado</dt><dd>{resumo.tempo}</dd></div>
        <div><dt>Jogadas</dt><dd>{resumo.jogadas}</dd></div>
        <div className="alerta"><dt>Perdíveis</dt><dd>{resumo.perdiveis}</dd></div>
        <div><dt>Online</dt><dd>{resumo.online ? "Sim" : "Nenhum"}</dd></div>
      </dl>

      <ol className="roteiro__etapas">
        {etapas.map((etapa, i) => {
          const aberto = aberta === etapa.numero;
          const completa = etapa.feitos === etapa.total;
          return (
            <li key={etapa.numero} className="etapa">
              <div className="etapa__trilho">
                <Emblema nivel={etapa.nivel} tamanho={32} />
                {i < etapas.length - 1 && <span className={completa ? "etapa__linha etapa__linha--feita" : "etapa__linha"} />}
              </div>
              <div className={aberto ? "etapa__cartao etapa__cartao--aberto" : "etapa__cartao"}>
                <button
                  type="button"
                  className="etapa__cabeca"
                  aria-expanded={aberto}
                  aria-controls={`etapa-${etapa.numero}`}
                  onClick={() => setAberta(aberto ? null : etapa.numero)}
                >
                  <span className="etapa__titulo">
                    <small>Etapa {etapa.numero} · {etapa.feitos} de {etapa.total}</small>
                    {etapa.titulo}
                  </span>
                  <span className="barra" aria-hidden="true">
                    <motion.span
                      className="barra__preenchida"
                      initial={{ scaleX: reduzir ? etapa.feitos / etapa.total : 0 }}
                      animate={{ scaleX: etapa.feitos / etapa.total }}
                      transition={{ duration: reduzir ? 0 : duracao.rota, ease: curva.saida }}
                    />
                  </span>
                  <motion.svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" animate={{ rotate: aberto ? 180 : 0 }} transition={{ duration: reduzir ? 0 : duracao.transicao }}>
                    <path d="M6 9l6 6 6-6" />
                  </motion.svg>
                </button>
                <AnimatePresence initial={false}>
                  {aberto && (
                    <motion.div
                      id={`etapa-${etapa.numero}`}
                      className="etapa__corpo"
                      initial={reduzir ? false : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={reduzir ? undefined : { height: 0, opacity: 0 }}
                      transition={{ duration: reduzir ? 0 : duracao.transicao, ease: curva.saida }}
                    >
                      <p>{etapa.descricao}</p>
                      <ul className="trofeus">
                        {etapa.trofeus.map((t, j) => (
                          <motion.li
                            key={t.id}
                            className={t.conquistado ? "trofeu trofeu--feito" : "trofeu"}
                            initial={reduzir ? false : { opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: reduzir ? 0 : j * escalonamento, duration: duracao.transicao, ease: curva.saida }}
                          >
                            {t.icone ? (
                              <span className="trofeu__midia">
                                <Capa src={t.icone} className={`trofeu__icone trofeu__icone--${t.nivel}`} />
                                <span className="trofeu__nivel">
                                  <Emblema nivel={t.nivel} tamanho={16} />
                                </span>
                              </span>
                            ) : (
                              <Emblema nivel={t.nivel} tamanho={28} />
                            )}
                            <span className="trofeu__texto">
                              <strong>{t.nome}</strong>
                              <span>{t.descricao}</span>
                            </span>
                            {t.conquistado && <span className="selo selo--feito">Conquistado</span>}
                            {!t.conquistado && t.perdivel && <span className="selo selo--perdivel">Perdível</span>}
                            {!t.conquistado && t.progresso && <span className="selo">{t.progresso}</span>}
                          </motion.li>
                        ))}
                      </ul>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
