"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

import { curva, duracao } from "@/lib/movimento";

import { Icone } from "./Icones";

function relogio(segundos: number): string {
  const m = Math.floor(segundos / 60);
  const s = segundos % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

// Espera honesta para a IA com busca na web (20 s a 2 min): diz o que está acontecendo,
// quanto costuma levar e quanto já passou. Nada de barra fingindo porcentagem.
export function EsperaPesquisa({
  titulo = "Pesquisando em guias de troféus e no YouTube…",
  detalhe = "Costuma levar de 20 s a 2 min. Fique nesta página: a resposta aparece aqui.",
  pergunta,
  desde,
}: {
  titulo?: string;
  detalhe?: string;
  pergunta?: string | null;
  // Quando o pedido começou (Date.now()). Assim o tempo não volta a zero ao trocar de aba.
  desde?: number | null;
}) {
  const [segundos, setSegundos] = useState(() => (desde ? Math.max(0, Math.floor((Date.now() - desde) / 1000)) : 0));

  useEffect(() => {
    const inicio = desde ?? Date.now();
    const id = window.setInterval(() => setSegundos(Math.floor((Date.now() - inicio) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, [desde]);

  const demorando = segundos >= 90;
  const reduzir = useReducedMotion();

  // Resposta rápida ao toque: a espera acende no lugar (só opacidade, sem deslocamento, porque na aba
  // Roteiro ela já chega dentro do painel que sobe).
  return (
    <motion.div
      className="espera"
      aria-busy="true"
      initial={reduzir ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduzir ? 0 : duracao.micro, ease: curva.saida }}
    >
      <div className="espera__topo">
        <span className="espera__icone" aria-hidden="true">
          <Icone nome="busca" tamanho={18} />
        </span>
        <div className="espera__texto" role="status">
          <strong>{titulo}</strong>
          <span>{demorando ? "Ainda pesquisando. Respostas detalhadas podem levar até 3 min." : detalhe}</span>
        </div>
        <span className="espera__tempo" aria-hidden="true">
          {relogio(segundos)}
        </span>
      </div>
      {pergunta && (
        <p className="espera__pergunta">
          <span className="sr-only">Sua pergunta: </span>
          {pergunta}
        </p>
      )}
      {/* Faixa indeterminada e calma: um brilho atravessa da esquerda para a direita, só com transform
          (CSS, roda no compositor). Parada e cheia com movimento reduzido. */}
      <span className="espera__faixa" aria-hidden="true">
        <span />
      </span>
    </motion.div>
  );
}
