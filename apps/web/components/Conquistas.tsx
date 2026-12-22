"use client";

import { motion, useReducedMotion } from "motion/react";

import { curva, duracao, escalonamento, molaPlatina } from "@/lib/movimento";
import { type FamiliaMedalha, type Medalha as DadosMedalha, NOME_FAMILIA } from "@/lib/perfil";

import { Emblema } from "./Emblema";
import { Icone } from "./Icones";
import { Medalha } from "./Medalha";
import { useNaTela } from "./useNaTela";

const ORDEM: FamiliaMedalha[] = ["platinas", "trofeus", "horas"];

function IconeFamilia({ familia }: { familia: FamiliaMedalha }) {
  if (familia === "platinas") return <Emblema nivel="platina" tamanho={18} decorativo />;
  return <Icone nome={familia === "trofeus" ? "trofeu" : "ampulheta"} tamanho={18} />;
}

// Conquistas como medalhas: platinas (medalha com fita), troféus (escudo) e horas (selo).
// Desbloqueadas entram com a mola da platina e brilham uma vez; bloqueadas ficam em silhueta, paradas,
// com o progresso em texto e numa barra.
export function Conquistas({ medalhas }: { medalhas: Partial<Record<FamiliaMedalha, DadosMedalha[]>> }) {
  const familias = ORDEM.filter((f) => medalhas[f]?.length);
  // Escalonamento contínuo entre as famílias (no máximo 8 em sequência): onde cada uma começa.
  let conta = 0;
  const inicios = familias.map((f) => {
    const inicio = conta;
    conta += medalhas[f]?.length ?? 0;
    return inicio;
  });
  return (
    <div className="conquistas">
      {familias.map((familia, k) => (
        <Familia key={familia} familia={familia} lista={medalhas[familia] ?? []} inicio={inicios[k]} />
      ))}
    </div>
  );
}

// Cada família anima quando aparece na tela (fica abaixo da dobra no perfil), uma vez.
function Familia({ familia, lista, inicio }: { familia: FamiliaMedalha; lista: DadosMedalha[]; inicio: number }) {
  const reduzir = useReducedMotion();
  const [ref, vista] = useNaTela<HTMLElement>();
  const feitas = lista.filter((m) => m.feita).length;
  return (
    <section ref={ref} className="conquistas__familia" aria-labelledby={`familia-${familia}`}>
      <h3 id={`familia-${familia}`} className="conquistas__titulo">
        <IconeFamilia familia={familia} />
        {NOME_FAMILIA[familia]}
        <span className="conquistas__conta">
          {feitas} de {lista.length}
        </span>
      </h3>
      <ul className="medalhas" data-quantos={lista.length}>
        {lista.map((m, j) => {
          const i = Math.min(inicio + j, 7);
          const atraso = i * escalonamento;
          const parada = reduzir || !m.feita;
          return (
            <li key={m.id} className={m.feita ? "medalha-item medalha-item--feita" : "medalha-item"} data-metal={m.metal} style={{ "--i": i } as React.CSSProperties}>
              <motion.span
                className="medalha-item__arte"
                initial={parada ? false : { opacity: 0, scale: 0.6 }}
                animate={parada || vista ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.6 }}
                transition={reduzir ? { duration: 0 } : { ...molaPlatina, delay: atraso, opacity: { duration: duracao.transicao, ease: curva.saida, delay: atraso } }}
              >
                <Medalha medalha={m} brilhar={vista} />
              </motion.span>
              <strong className="medalha-item__titulo">{m.titulo}</strong>
              <span className="medalha-item__detalhe">{m.detalhe}</span>
              {!m.feita && (
                <span className="barra medalha-item__barra" aria-hidden="true">
                  <span className="barra__preenchida" style={{ transform: `scaleX(${m.progresso})` }} />
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
