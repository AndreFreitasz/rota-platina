"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";

import { mola } from "@/lib/movimento";
import { estiloDoTema } from "@/lib/temas";
import type { Platina } from "@/lib/tipos";

import { Capa } from "./Capa";
import { Emblema } from "./Emblema";

function quando(data?: string | null): string {
  if (!data) return "";
  const d = new Date(data);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("pt-BR", { month: "short", year: "numeric" }).replace(" de ", " ");
}

// Cada platina com a cara do seu jogo: arte, cores e a fonte do gênero.
export function CartaoPlatina({ platina, nova = false }: { platina: Platina; nova?: boolean }) {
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
        <Capa src={meta.capa ?? meta.fundo} largura={360} cor={meta.cor_base} className="cartao-platina__arte" />
        <span className="cartao-platina__selo" aria-hidden="true">
          <Emblema nivel="platina" tamanho={26} brilho={nova} />
        </span>
        <span className="cartao-platina__texto">
          <strong className="tema-titulo">{platina.nome}</strong>
          <span>
            {nova ? "Nova · " : ""}
            {quando(platina.data)}
            {platina.horas ? ` · ${Math.round(platina.horas)} h` : ""}
          </span>
        </span>
      </Link>
    </motion.div>
  );
}
