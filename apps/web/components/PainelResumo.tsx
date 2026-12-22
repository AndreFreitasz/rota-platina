"use client";

import { motion, useReducedMotion } from "motion/react";

import { curva, duracao } from "@/lib/movimento";
import type { EtapaRoteiro, Nivel, ResumoRoteiro } from "@/lib/tipos";

import { Emblema } from "./Emblema";
import { Icone } from "./Icones";
import { TextoDestaque } from "./TextoDestaque";

const NIVEIS: Nivel[] = ["bronze", "prata", "ouro", "platina"];
const NOMES: Record<Nivel, string> = { bronze: "de bronze", prata: "de prata", ouro: "de ouro", platina: "de platina" };

function rotuloDificuldade(n: number): string {
  if (n <= 3) return "Tranquila";
  if (n <= 6) return "Moderada";
  if (n <= 8) return "Difícil";
  return "Brutal";
}

// Texto que só existe para não deixar o campo vazio ("—", "null") conta como sem dado.
function temTexto(v: string | null | undefined): v is string {
  const t = (v ?? "").trim();
  return t !== "" && !/^[—–-]+$/.test(t) && t !== "null" && t !== "undefined";
}

// O medidor anda pela rota: do bronze (pedra bruta) até o diamante. Cada traço é um ponto de 1 a 10.
function Medidor({ valor }: { valor: number }) {
  return (
    <div
      className="medidor"
      role="meter"
      aria-label={`Dificuldade ${valor} de 10`}
      aria-valuemin={1}
      aria-valuemax={10}
      aria-valuenow={valor}
      aria-valuetext={`${valor} de 10, ${rotuloDificuldade(valor).toLowerCase()}`}
    >
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} className={i < valor ? "medidor__traco medidor__traco--cheio" : "medidor__traco"} style={{ "--i": i } as React.CSSProperties} />
      ))}
    </div>
  );
}

// Infos gerais do roteiro. Campo sem dado some (nunca "null", "—" sozinho ou medidor zerado).
export function PainelResumo({ resumo, etapas }: { resumo: ResumoRoteiro; etapas: EtapaRoteiro[] }) {
  const trofeus = etapas.flatMap((e) => e.trofeus);
  const porNivel = NIVEIS.map((nivel) => ({ nivel, total: trofeus.filter((t) => t.nivel === nivel).length })).filter((x) => x.total > 0);
  const feitos = trofeus.filter((t) => t.conquistado).length;
  const faltam = trofeus.length - feitos;
  const bruta = Number(resumo.dificuldade);
  const dificuldade = Number.isFinite(bruta) && bruta >= 1 ? Math.min(10, Math.round(bruta)) : null;
  const jogadas = Number.isFinite(resumo.jogadas) && resumo.jogadas >= 1 ? Math.round(resumo.jogadas) : null;
  const perdiveis = Number.isFinite(resumo.perdiveis) && resumo.perdiveis >= 0 ? resumo.perdiveis : null;
  const fracao = trofeus.length > 0 ? feitos / trofeus.length : 0;
  const reduzir = useReducedMotion();

  return (
    <section className="painel" aria-label="Visão geral da platina">
      {dificuldade !== null && (
        <div className="painel__dificuldade">
          <div className="painel__dificuldade-topo">
            <span className="painel__rotulo">
              <Icone nome="medidor" tamanho={16} />
              Dificuldade
            </span>
            <span className="painel__nota-texto">{rotuloDificuldade(dificuldade)}</span>
          </div>
          <p className="painel__nota">
            <span className="sr-only">Dificuldade </span>
            {dificuldade}
            <small> de 10</small>
          </p>
          <Medidor valor={dificuldade} />
        </div>
      )}

      <dl className="painel__numeros">
        {temTexto(resumo.tempo) && (
          <div>
            <dt>
              <Icone nome="relogio" tamanho={16} />
              Tempo
            </dt>
            <dd>{resumo.tempo}</dd>
          </div>
        )}
        {jogadas !== null && (
          <div>
            <dt>
              <Icone nome="jogadas" tamanho={16} />
              Jogadas
            </dt>
            <dd>{jogadas}</dd>
          </div>
        )}
        {perdiveis !== null && (
          <div className={perdiveis > 0 ? "painel__perdiveis" : undefined}>
            <dt>
              <Icone nome="alerta" tamanho={16} />
              Perdíveis
            </dt>
            <dd>{perdiveis}</dd>
          </div>
        )}
        <div>
          <dt>
            <Icone nome="globo" tamanho={16} />
            Online
          </dt>
          <dd>{resumo.online ? "Sim" : "Nenhum"}</dd>
        </div>
      </dl>

      {trofeus.length > 0 && (
        <div className="painel__trofeus">
          <ul className="painel__niveis" aria-label="Troféus do roteiro por nível">
            {porNivel.map(({ nivel, total }) => (
              <li key={nivel} data-nivel={nivel}>
                <Emblema nivel={nivel} tamanho={18} decorativo />
                <strong>{total}</strong>
                <span className="sr-only">{NOMES[nivel]}</span>
              </li>
            ))}
          </ul>
          <p className="painel__faltam">
            {feitos === 0 ? (
              <>
                <strong>{trofeus.length}</strong> troféus no roteiro
              </>
            ) : faltam === 0 ? (
              <strong>Tudo conquistado</strong>
            ) : (
              <>
                Faltam <strong>{faltam}</strong> de {trofeus.length}
              </>
            )}
          </p>
          {feitos > 0 && (
            // Rota avançando: corre de 0 até o feito, da esquerda para a direita, depois que o painel
            // assenta (a aba sobe em `transicao`). Com movimento reduzido, já nasce no valor.
            <span className="rota rota--grossa painel__rota" aria-hidden="true">
              <motion.span
                className="rota__preenchida"
                style={{ transformOrigin: "left" }}
                initial={{ scaleX: reduzir ? fracao : 0 }}
                animate={{ scaleX: fracao }}
                transition={{ delay: reduzir ? 0 : duracao.transicao, duration: reduzir ? 0 : duracao.rota * 1.4, ease: curva.saida }}
              />
            </span>
          )}
        </div>
      )}
    </section>
  );
}

export function Dicas({ dicas }: { dicas?: string[] }) {
  const lista = (dicas ?? []).map((d) => d.trim()).filter(Boolean);
  if (lista.length === 0) return null;
  return (
    <section className="dicas" aria-labelledby="titulo-dicas">
      <h3 id="titulo-dicas" className="dicas__titulo">
        <Icone nome="dica" tamanho={18} />
        Antes de começar
      </h3>
      <ul className="dicas__lista">
        {lista.map((d, i) => (
          <li key={i}>
            <TextoDestaque texto={d} />
          </li>
        ))}
      </ul>
    </section>
  );
}
