"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";

import { mola } from "@/lib/movimento";
import { mesAno } from "@/lib/perfil";
import { estiloDoTema } from "@/lib/temas";
import type { Platina } from "@/lib/tipos";

import { Capa } from "./Capa";
import { TrofeuDoJogo } from "./TrofeuDoJogo";

// Cada platina vira um troféu personalizado: a capa lapidada com as cores do jogo, num pedestal,
// e o nome na fonte do gênero. A 1ª, a 10ª, a 25ª… ganham a fita do marco.
export function CartaoPlatina({ platina, nova = false, marco }: { platina: Platina; nova?: boolean; marco?: number }) {
  const reduzir = useReducedMotion();
  const { meta } = platina;
  return (
    <motion.div whileHover={reduzir ? undefined : { scale: 1.04, y: -2 }} whileTap={reduzir ? undefined : { scale: 0.98 }} transition={mola} className="cartao-platina__mola">
      <Link
        href={`/platina/?id=${encodeURIComponent(platina.jogo_id)}`}
        className={nova ? "cartao-platina cartao-platina--nova" : "cartao-platina"}
        style={estiloDoTema(meta.tema, meta.cor_base, meta.cor_destaque)}
        aria-label={`${platina.nome}: ver a celebração da platina`}
        title={platina.nome}
      >
        <span className="cartao-platina__palco" aria-hidden="true">
          <Capa src={meta.fundo ?? meta.capa} largura={360} cor={meta.cor_base} className="cartao-platina__arte" />
          <TrofeuDoJogo nome={platina.nome} meta={meta} />
          <span className="cartao-platina__pedestal" />
        </span>
        {marco && <span className="cartao-platina__marco">{marco}ª platina</span>}
        <span className="cartao-platina__texto">
          <strong className="tema-titulo">{platina.nome}</strong>
          <span>
            {nova ? "Nova · " : ""}
            {mesAno(platina.data)}
            {platina.horas ? ` · ${Math.round(platina.horas)} h` : ""}
          </span>
        </span>
      </Link>
    </motion.div>
  );
}
