"use client";

import { motion, useReducedMotion } from "motion/react";

import { curva, duracao } from "@/lib/movimento";
import type { Nivel as NivelTrofeu, Resumo } from "@/lib/tipos";

import { Emblema } from "./Emblema";

// A faixa do nível segue a rota da pedra: bronze → prata → ouro → platina.
const PEDRA: Record<string, NivelTrofeu> = { "Pedra bruta": "bronze", Lapidada: "prata", Facetada: "ouro", Diamante: "platina" };
const NOVA_FAIXA: Record<number, string> = { 10: "Lapidada", 25: "Facetada", 50: "Diamante" };

// Nível do caçador: XP de todos os troféus (bronze 15, prata 30, ouro 90, platina 300).
export function Nivel({ resumo, compacto = false }: { resumo: Resumo; compacto?: boolean }) {
  const reduzir = useReducedMotion();
  const faixaXp = Math.max(1, resumo.xp_proximo - resumo.xp_nivel);
  const valor = Math.min(1, Math.max(0, (resumo.xp - resumo.xp_nivel) / faixaXp));
  const faltam = Math.max(0, resumo.xp_proximo - resumo.xp);
  const prox = resumo.proxima_conquista;
  const pedra = PEDRA[resumo.faixa] ?? "bronze";
  const novaFaixa = NOVA_FAIXA[resumo.nivel + 1];
  return (
    <section className={compacto ? "cartao nivel nivel--compacto" : "cartao nivel"} aria-label="Seu nível">
      <div className="nivel__topo">
        <span className={`nivel__numero nivel__numero--${pedra}`} aria-hidden="true">
          {resumo.nivel}
          <Emblema nivel={pedra} tamanho={20} decorativo />
        </span>
        <div>
          <strong>Nível {resumo.nivel} · {resumo.faixa}</strong>
          <span className="discreto">{resumo.xp.toLocaleString("pt-BR")} XP no total</span>
        </div>
      </div>
      <span className="rota rota--grossa" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(valor * 100)} aria-label={`Progresso até o nível ${resumo.nivel + 1}`}>
        <motion.span
          className="rota__preenchida"
          initial={{ scaleX: reduzir ? valor : 0 }}
          animate={{ scaleX: valor }}
          transition={{ delay: reduzir ? 0 : duracao.transicao, duration: reduzir ? 0 : duracao.rota * 1.4, ease: curva.saida }}
        />
      </span>
      <p className="discreto">
        Faltam <strong className="nivel__falta">{faltam.toLocaleString("pt-BR")} XP</strong> para o nível {resumo.nivel + 1}{novaFaixa ? `, ${novaFaixa}` : ""}. Uma platina vale 300.
      </p>
      {!compacto && prox && prox.meta && (
        <p className="nivel__meta">
          Próxima conquista: <strong>{prox.titulo}</strong> <span className="discreto">· {prox.atual} de {prox.meta}</span>
        </p>
      )}
    </section>
  );
}
