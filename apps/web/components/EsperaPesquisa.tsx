"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

import { curva, duracao } from "@/lib/movimento";

import { Icone } from "./Icones";

function relogio(segundos: number): string {
  const m = Math.floor(segundos / 60);
  const s = segundos % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

// O que a IA está fazendo em cada espera. As frases avançam com o tempo e param na última
// (nunca voltam ao começo, para não parecer que travou).
export const ETAPAS_PASSO = [
  "Lendo seus troféus…",
  "Verificando o próximo troféu…",
  "Consultando o roteiro do jogo…",
  "Gerando a dica…",
  "Quase pronto…",
];
export const ETAPAS_ROTEIRO = [
  "Buscando guias de troféus deste jogo…",
  "Lendo os guias e os vídeos…",
  "Separando as etapas da platina…",
  "Escrevendo como conquistar cada troféu…",
  "Conferindo os perdíveis…",
  "Calculando as horas de cada etapa…",
  "Revisando o roteiro…",
];
export const ETAPAS_PERGUNTA = [
  "Entendendo a sua dúvida…",
  "Pesquisando em guias de troféus…",
  "Procurando vídeos no YouTube…",
  "Comparando as fontes…",
  "Montando o passo a passo…",
  "Revisando a resposta…",
];

// Espera honesta para a IA: diz o que está acontecendo, quanto costuma levar e quanto já passou.
// Nada de barra fingindo porcentagem.
export function EsperaPesquisa({
  titulo = "Pesquisando em guias de troféus e no YouTube…",
  detalhe = "Costuma levar de 20 s a 2 min. Fique nesta página: a resposta aparece aqui.",
  pergunta,
  desde,
  etapas,
  intervalo = 6,
  compacta = false,
}: {
  titulo?: string;
  detalhe?: string;
  pergunta?: string | null;
  // Quando o pedido começou (Date.now()). Assim o tempo não volta a zero ao trocar de aba.
  desde?: number | null;
  etapas?: string[];
  intervalo?: number; // segundos em cada frase
  compacta?: boolean;
}) {
  const [segundos, setSegundos] = useState(() => (desde ? Math.max(0, Math.floor((Date.now() - desde) / 1000)) : 0));

  useEffect(() => {
    const inicio = desde ?? Date.now();
    const id = window.setInterval(() => setSegundos(Math.floor((Date.now() - inicio) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, [desde]);

  const demorando = segundos >= 90;
  const reduzir = useReducedMotion();
  const frase = etapas?.length ? etapas[Math.min(etapas.length - 1, Math.floor(segundos / intervalo))] : titulo;

  // Resposta rápida ao toque: a espera acende no lugar (só opacidade, sem deslocamento, porque na aba
  // Roteiro ela já chega dentro do painel que sobe).
  return (
    <motion.div
      className={compacta ? "espera espera--compacta" : "espera"}
      aria-busy="true"
      initial={reduzir ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduzir ? 0 : duracao.micro, ease: curva.saida }}
    >
      <div className="espera__topo">
        <span className="espera__icone" aria-hidden="true">
          <Icone nome="busca" tamanho={18} />
        </span>
        <div className="espera__texto">
          {/* Leitor de tela ouve uma vez o que está acontecendo; as frases que trocam ficam só na tela. */}
          <span className="sr-only" role="status">
            {titulo}
          </span>
          <span className="espera__frase" aria-hidden="true">
            <AnimatePresence mode="wait" initial={false}>
              <motion.strong
                key={frase}
                initial={reduzir ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={reduzir ? undefined : { opacity: 0 }}
                transition={{ duration: reduzir ? 0 : duracao.micro, ease: curva.saida }}
              >
                {frase}
              </motion.strong>
            </AnimatePresence>
          </span>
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
