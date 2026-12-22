"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useState } from "react";

import {
  curva,
  duracao,
  escalonamentoCelebracao,
  escalonamentoFaiscas,
  molaPlatina,
  sequenciaPlatina as seq,
} from "@/lib/movimento";
import { estiloDoTema, imagemPSN } from "@/lib/temas";
import type { MetaJogo } from "@/lib/tipos";

import { Emblema } from "./Emblema";

// Faíscas que sobem sobre a arte do jogo (posição em %). Entram depois de tudo, uma a cada 0,35 s.
const FAISCAS = [
  { x: 14, y: 62 }, { x: 72, y: 24 }, { x: 38, y: 80 },
  { x: 84, y: 58 }, { x: 26, y: 30 }, { x: 60, y: 74 },
];

// O momento da platina, com a cara do jogo. A sequência está em sequenciaPlatina (lib/movimento):
// arte assenta · diamante gira · raios na cor do jogo · reflexo atravessa a arte · nome do jogo na fonte
// do tema · números · conquista · botão · faíscas. A página só monta isto com a arte já decodificada.
export function Celebracao({
  jogo,
  meta,
  horas,
  trofeus,
  posicao,
  conquista,
}: {
  jogo: string;
  meta: MetaJogo;
  horas?: number | null;
  trofeus: number;
  posicao: number;
  conquista?: string | null;
}) {
  const reduzir = useReducedMotion();
  const [arteNaTela, setArteNaTela] = useState(false);
  const em = (atraso: number) => ({ delay: reduzir ? 0 : atraso, duration: reduzir ? 0 : duracao.transicao * 1.6, ease: curva.saida });
  const subir = reduzir ? false : { opacity: 0, y: 16 };
  const arte = imagemPSN(meta.fundo ?? meta.capa, 1600);
  const numeros: [string, string][] = [
    ["100%", trofeus ? `dos ${trofeus} troféus` : "dos troféus"],
    ...(horas ? ([[`${Math.round(horas)} h`, "jogadas"]] as [string, string][]) : []),
    [`${posicao}ª`, "platina sua"],
  ];
  // A PS Store manda o código do gênero (ACTION) e o nome traduzido (Ação): só o traduzido aparece.
  const generos = meta.generos.filter((g) => !/^[A-Z_]+$/.test(g));
  const tamanho = jogo.length > 36 ? "longo" : jogo.length > 22 ? "medio" : undefined;

  return (
    <div className="celebracao" style={estiloDoTema(meta.tema, meta.cor_base, meta.cor_destaque)}>
      <div className="celebracao__palco" aria-hidden="true">
        {arte && (
          <motion.img
            className="celebracao__arte"
            src={arte}
            alt=""
            referrerPolicy="no-referrer"
            decoding="async"
            onLoad={() => setArteNaTela(true)}
            initial={reduzir ? false : { opacity: 0, scale: 1.14 }}
            animate={reduzir || arteNaTela ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 1.14 }}
            transition={{ duration: reduzir ? 0 : duracao.palco, ease: curva.saida }}
          />
        )}
        <div className="celebracao__veu" />
        {!reduzir && arteNaTela && (
          <motion.div
            className="celebracao__reflexo"
            initial={{ x: "-120%", opacity: 0 }}
            animate={{ x: "120%", opacity: [0, 1, 0] }}
            transition={{ delay: seq.reflexo, duration: duracao.rota, ease: curva.travessia }}
          />
        )}
        <motion.div
          className="celebracao__raios"
          initial={reduzir ? false : { opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={em(seq.raios)}
        />
        {!reduzir &&
          FAISCAS.map((f, i) => (
            <motion.span
              key={i}
              className="celebracao__faisca"
              style={{ left: `${f.x}%`, top: `${f.y}%` }}
              initial={{ opacity: 0, y: 12, scale: 0.6 }}
              animate={{ opacity: [0, 1, 0], y: -48, scale: 1 }}
              transition={{ delay: seq.faiscas + i * escalonamentoFaiscas, duration: duracao.faisca, ease: curva.saida, repeat: 1 }}
            />
          ))}
      </div>

      <motion.div
        className="celebracao__diamante"
        initial={reduzir ? false : { scale: 0.4, rotate: -45, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={
          reduzir
            ? { duration: 0 }
            : { ...molaPlatina, delay: seq.diamante, opacity: { delay: seq.diamante, duration: duracao.transicao, ease: curva.saida } }
        }
      >
        <Emblema nivel="platina" tamanho={140} brilho />
      </motion.div>

      <motion.div className="celebracao__titulo" initial={subir} animate={{ opacity: 1, y: 0 }} transition={em(seq.titulo)}>
        <span>Platina</span>
        <h1 className="tema-titulo" data-tamanho={tamanho}>{jogo}</h1>
        {generos.length > 0 && <p>{generos.slice(0, 2).join(" · ")}</p>}
      </motion.div>

      <ul className="celebracao__numeros">
        {numeros.map(([valor, rotulo], i) => (
          <motion.li key={rotulo} initial={subir} animate={{ opacity: 1, y: 0 }} transition={em(seq.numeros + i * escalonamentoCelebracao)}>
            <strong>{valor}</strong>
            <span>{rotulo}</span>
          </motion.li>
        ))}
      </ul>

      {conquista && (
        <motion.p className="celebracao__conquista" initial={subir} animate={{ opacity: 1, y: 0 }} transition={em(seq.conquista)}>
          <small>Conquista desbloqueada</small>
          {conquista}
        </motion.p>
      )}

      <motion.div className="celebracao__acoes" initial={reduzir ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={em(seq.acoes)}>
        <Link href="/perfil/" className="botao botao--claro">
          Ver na minha estante
        </Link>
      </motion.div>
    </div>
  );
}
