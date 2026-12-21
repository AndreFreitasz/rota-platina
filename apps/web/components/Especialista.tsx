"use client";

import { useState } from "react";

import { useVoz } from "@/lib/useVoz";

import { Emblema } from "./Emblema";

export function Especialista({
  pergunta,
  aoEscolherCapitulo,
  aoPerguntar,
  resposta,
}: {
  pergunta?: string | null;
  aoEscolherCapitulo: (capitulo: string) => void;
  aoPerguntar: (texto: string, porVoz: boolean) => void;
  resposta?: string | null;
}) {
  const [capitulo, setCapitulo] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const voz = useVoz();

  return (
    <section className="especialista" aria-label="Especialista Rota">
      <header>
        <Emblema nivel="platina" tamanho={18} decorativo />
        <strong>Especialista Rota</strong>
        <span>IA · Claude</span>
      </header>
      {resposta ? <p aria-live="polite">{resposta}</p> : pergunta && <p>{pergunta}</p>}
      {pergunta && !resposta && (
        <div className="chips">
          {["Capítulo 5", "Capítulo 6"].map((c) => (
            <button
              key={c}
              type="button"
              className="chip"
              aria-pressed={capitulo === c}
              onClick={() => {
                setCapitulo(c);
                aoEscolherCapitulo(c);
              }}
            >
              {c}
            </button>
          ))}
        </div>
      )}
      <form
        className="pergunta"
        onSubmit={(e) => {
          e.preventDefault();
          if (texto.trim()) aoPerguntar(texto.trim(), false);
          setTexto("");
        }}
      >
        <label htmlFor="pergunta-ia" className="sr-only">
          Pergunte ao especialista
        </label>
        <input id="pergunta-ia" value={texto} maxLength={500} onChange={(e) => setTexto(e.target.value)} placeholder="Pergunte sobre este jogo" />
        <button
          type="button"
          className="mic"
          aria-label={voz.ouvindo ? "Ouvindo" : "Perguntar por voz"}
          aria-pressed={voz.ouvindo}
          disabled={!voz.suportado}
          title={voz.suportado ? undefined : "Este navegador não tem reconhecimento de voz"}
          onClick={() => voz.ouvir((falado) => aoPerguntar(falado, true))}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          </svg>
        </button>
      </form>
    </section>
  );
}
