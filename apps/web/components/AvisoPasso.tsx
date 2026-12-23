"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Fragment, useEffect, useState } from "react";

import { curva, duracao } from "@/lib/movimento";

import { ETAPAS_PASSO } from "./EsperaPesquisa";
import { Icone } from "./Icones";

const MAXIMO_NOMES = 3;

// "A", "A e B", "A, B e C", "A, B, C e mais 2 troféus".
function partesDosNomes(nomes: string[]): string[] {
  const visiveis = nomes.slice(0, MAXIMO_NOMES);
  const resto = nomes.length - visiveis.length;
  return resto > 0 ? [...visiveis, `mais ${resto} ${resto === 1 ? "troféu" : "troféus"}`] : visiveis;
}

function juntar<T>(partes: T[], ponte: (i: number) => string): (T | string)[] {
  return partes.flatMap((p, i) => (i === 0 ? [p] : [ponte(i), p]));
}

const ponteDe = (total: number) => (i: number) => (i === total - 1 ? " e " : ", ");

// Texto simples, para leitor de tela.
export function textoTrofeusNovos(nomes: string[]): string {
  const partes = partesDosNomes(nomes);
  return `Você conquistou ${juntar(partes, ponteDe(partes.length)).join("")}!`;
}

// Troféu novo na PSN desde o passo anterior: a conquista em cima do passo que foi refeito por causa dela.
export function AvisoTrofeusNovos({ nomes, aoFechar }: { nomes: string[]; aoFechar: () => void }) {
  const reduzir = useReducedMotion();
  const partes = partesDosNomes(nomes);
  const temResto = nomes.length > MAXIMO_NOMES;

  return (
    // Entra como card ("Entrar na tela"). Celebração mais rica, se fizer sentido: agente animacao.
    <motion.div
      className="trofeus-novos"
      initial={reduzir ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduzir ? undefined : { opacity: 0 }}
      transition={{ duration: reduzir ? 0 : duracao.transicao, ease: curva.saida }}
    >
      <span className="trofeus-novos__icone" aria-hidden="true">
        <Icone nome="trofeu" tamanho={20} />
      </span>
      <p className="trofeus-novos__texto">
        Você conquistou{" "}
        {juntar(
          partes.map((p, i) => (temResto && i === partes.length - 1 ? <Fragment key={i}>{p}</Fragment> : <strong key={i}>{p}</strong>)),
          ponteDe(partes.length),
        ).map((p, i) => (typeof p === "string" ? <Fragment key={`p${i}`}>{p}</Fragment> : p))}
        !<span className="trofeus-novos__sub">Seu próximo passo foi atualizado.</span>
      </p>
      <button type="button" className="trofeus-novos__fechar" aria-label="Fechar aviso de troféu novo" onClick={aoFechar}>
        <span aria-hidden="true">×</span>
      </button>
    </motion.div>
  );
}

// Linha discreta acima do passo enquanto a API confere os troféus ou monta outro passo. O passo da tela
// continua lá. Ao conferir, só aparece se demorar um pouco (300 ms): a resposta guardada costuma voltar antes.
export function ProgressoPasso({ modo }: { modo: "conferindo" | "refazendo" }) {
  const reduzir = useReducedMotion();
  const [visivel, setVisivel] = useState(modo === "refazendo");
  const [segundos, setSegundos] = useState(0);

  useEffect(() => {
    if (visivel) return;
    const id = window.setTimeout(() => setVisivel(true), 300);
    return () => window.clearTimeout(id);
  }, [visivel]);

  useEffect(() => {
    if (modo !== "refazendo") return;
    const inicio = Date.now();
    const id = window.setInterval(() => setSegundos(Math.floor((Date.now() - inicio) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, [modo]);

  // Refazendo: as mesmas frases da espera do passo, uma a cada 4 s, parando na última.
  const frase = modo === "conferindo" ? "Conferindo seus troféus na PSN…" : ETAPAS_PASSO[Math.min(ETAPAS_PASSO.length - 1, Math.floor(segundos / 4))];
  const anuncio = modo === "conferindo" ? "Conferindo seus troféus na PSN" : "Montando seu próximo passo";

  if (!visivel) return null;
  return (
    <motion.p
      className="passo-progresso"
      initial={reduzir ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reduzir ? undefined : { opacity: 0 }}
      transition={{ duration: reduzir ? 0 : duracao.micro, ease: curva.saida }}
    >
      {/* Aro girando (CSS, só transform); parado com movimento reduzido. */}
      <span className="passo-progresso__marca" aria-hidden="true" />
      <span className="sr-only" role="status">
        {anuncio}
      </span>
      <span className="passo-progresso__frase" aria-hidden="true">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={frase}
            initial={reduzir ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduzir ? undefined : { opacity: 0 }}
            transition={{ duration: reduzir ? 0 : duracao.micro, ease: curva.saida }}
          >
            {frase}
          </motion.span>
        </AnimatePresence>
      </span>
    </motion.p>
  );
}
