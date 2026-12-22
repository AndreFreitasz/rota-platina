"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Capa } from "@/components/Capa";
import { buscarNaLoja } from "@/lib/api";
import { curva, duracao, escalonamento } from "@/lib/movimento";
import type { ResultadoBusca } from "@/lib/tipos";

// Busca na PlayStation Store: qualquer jogo, mesmo fora da biblioteca do jogador.
export default function Buscar() {
  const reduzir = useReducedMotion();
  const [termo, setTermo] = useState("");
  const [resultados, setResultados] = useState<ResultadoBusca[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const pedido = useRef(0);

  useEffect(() => {
    const q = termo.trim();
    if (q.length < 2) {
      setResultados(null);
      setErro(null);
      return;
    }
    const meu = ++pedido.current;
    const espera = setTimeout(() => {
      setBuscando(true);
      buscarNaLoja(q)
        .then((r) => meu === pedido.current && (setResultados(r), setErro(null)))
        .catch((e: Error) => meu === pedido.current && setErro(e.message))
        .finally(() => meu === pedido.current && setBuscando(false));
    }, 700);
    return () => clearTimeout(espera);
  }, [termo]);

  return (
    <div className="pagina busca">
      <header className="saudacao">
        <p>Qualquer jogo da PlayStation</p>
        <h1>Buscar</h1>
      </header>
      <form className="busca__campo" role="search" onSubmit={(e) => e.preventDefault()}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
        <label htmlFor="termo" className="sr-only">Nome do jogo</label>
        <input
          id="termo"
          type="search"
          inputMode="search"
          autoComplete="off"
          enterKeyHint="search"
          maxLength={60}
          placeholder="Nome do jogo, em inglês ou parte dele"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          autoFocus
        />
        {buscando && (
          <span className="busca__status" aria-hidden="true">
            <span className="busca__girando" />
            Buscando…
          </span>
        )}
      </form>
      <p className="sr-only" role="status">
        {buscando
          ? "Buscando…"
          : resultados
            ? resultados.length
              ? `${resultados.length} ${resultados.length === 1 ? "jogo encontrado" : "jogos encontrados"}`
              : "Nada encontrado"
            : ""}
      </p>

      {erro && <p className="aviso" role="alert">{erro}</p>}
      {!resultados && !erro && (
        <p className="discreto">Digite pelo menos 2 letras. Os jogos da sua biblioteca aparecem marcados.</p>
      )}
      {resultados && resultados.length === 0 && (
        <div className="cartao vazio">
          <h2>Nada encontrado para “{termo.trim()}”</h2>
          <p className="discreto">Jogos de PS3, Vita e PC não aparecem na busca da PS Store. Tente o nome em inglês.</p>
        </div>
      )}
      {resultados && resultados.length > 0 && (
        <ul className="resultados">
          {resultados.map((r, i) => (
            <motion.li
              key={r.titulo_id}
              initial={reduzir ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduzir ? 0 : Math.min(i, 7) * escalonamento, duration: duracao.transicao, ease: curva.saida }}
            >
              <Link href={`/jogo/?titulo=${r.titulo_id}`} className="resultado">
                <Capa src={r.capa} largura={300} className="resultado__capa" />
                <span className="resultado__texto">
                  <strong>{r.nome}</strong>
                  <span className="discreto">{r.plataformas.join(" · ") || r.plataforma}</span>
                  {r.na_biblioteca && <span className="selo selo--platina">Na sua biblioteca</span>}
                </span>
              </Link>
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  );
}
