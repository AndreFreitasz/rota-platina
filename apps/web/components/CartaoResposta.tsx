"use client";

import { useState } from "react";

import type { RespostaEspecialista } from "@/lib/tipos";

import { Icone } from "./Icones";
import { ListaFontes, ListaVideos } from "./Referencias";
import { TextoDestaque, semMarcas } from "./TextoDestaque";

// Texto que a leitura por voz fala: a resposta e, em seguida, os passos em ordem.
export function falaDaResposta(r: RespostaEspecialista): string {
  const passos = r.passos.map((p, i) => `Passo ${i + 1}: ${semMarcas(p)}`).join(" ");
  return [semMarcas(r.resposta), passos && `Passo a passo. ${passos}`].filter(Boolean).join(" ");
}

function paragrafos(texto: string): string[] {
  return texto
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

// Resposta do Especialista em blocos: texto em parágrafos, onde e quanto tempo, perdíveis,
// passo a passo numerado, vídeos e fontes. Tudo texto puro (nada de HTML vindo da IA).
export function CartaoResposta({
  pergunta,
  resposta: r,
  aoOuvir,
  anterior = false,
}: {
  pergunta: string;
  resposta: RespostaEspecialista;
  aoOuvir?: (texto: string) => void;
  // Respostas mais antigas da sessão: mesmo conteúdo, visual mais discreto.
  anterior?: boolean;
}) {
  // Decidido já no primeiro quadro: se o botão "Ouvir" aparecesse um quadro depois, o cartão cresceria
  // e o histórico abaixo daria um pulo logo depois da entrada. O cartão só existe no navegador (o
  // histórico vem do sessionStorage), então não há HTML do servidor para divergir.
  const [podeFalar] = useState(() => typeof window !== "undefined" && "speechSynthesis" in window);

  return (
    <article className={anterior ? "resposta resposta--anterior" : "resposta"}>
      <p className="resposta__pergunta">
        <span className="resposta__voce">Você perguntou</span>
        {pergunta}
      </p>

      {(r.onde || r.tempo) && (
        <ul className="resposta__chips">
          {r.onde && (
            <li className="chip-info chip-info--rotulado">
              <Icone nome="local" tamanho={14} />
              <span className="chip-info__rotulo">Onde</span>
              <span>{r.onde}</span>
            </li>
          )}
          {r.tempo && (
            <li className="chip-info chip-info--rotulado">
              <Icone nome="relogio" tamanho={14} />
              <span className="chip-info__rotulo">Tempo</span>
              <span>{r.tempo}</span>
            </li>
          )}
        </ul>
      )}

      <div className="resposta__texto">
        {paragrafos(r.resposta).map((p, i) => (
          <p key={i}>
            <TextoDestaque texto={p} />
          </p>
        ))}
      </div>

      {r.perdiveis.length > 0 && (
        <ul className="resposta__perdiveis">
          {r.perdiveis.map((p, i) => (
            <li key={i} className="aviso-perdivel">
              <Icone nome="alerta" tamanho={18} />
              <span>
                <strong>Perdível</strong> <TextoDestaque texto={p} />
              </span>
            </li>
          ))}
        </ul>
      )}

      {r.passos.length > 0 && (
        <div className="resposta__passos">
          <h4 className="resposta__subtitulo">Passo a passo</h4>
          <ol className="passos">
            {r.passos.map((p, i) => (
              <li key={i}>
                <span className="passos__numero" aria-hidden="true">
                  {i + 1}
                </span>
                <span>
                  <TextoDestaque texto={p} />
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}

      <ListaVideos videos={r.videos} />
      <ListaFontes fontes={r.fontes} />

      {aoOuvir && podeFalar && (
        <div className="resposta__acoes">
          <button type="button" className="botao botao--secundario" onClick={() => aoOuvir(falaDaResposta(r))}>
            <Icone nome="som" tamanho={18} />
            Ouvir a resposta
          </button>
        </div>
      )}
    </article>
  );
}
