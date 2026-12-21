"use client";

import { motion, useReducedMotion } from "motion/react";

import { Emblema } from "@/components/Emblema";
import { perfilExemplo as p } from "@/lib/exemplo";
import { curva, duracao, escalonamento } from "@/lib/movimento";

export default function Perfil() {
  const reduzir = useReducedMotion();
  const maxHoras = Math.max(...p.horasPorJogo.map((h) => h.horas));

  return (
    <div className="pagina perfil">
      <header className="perfil__topo">
        <div className="avatar" aria-hidden="true">
          <span>AF</span>
        </div>
        <div>
          <h1>{p.nome}</h1>
          <p className="discreto">ID PSN: {p.onlineId}</p>
          <p>{p.bio}</p>
        </div>
      </header>

      <dl className="numeros">
        <div className="numeros__platina"><dt>platinas</dt><dd>{p.platinas}</dd></div>
        <div><dt>jogos</dt><dd>{p.jogos}</dd></div>
        <div><dt>horas</dt><dd>{p.horas.toLocaleString("pt-BR")}</dd></div>
      </dl>

      <section aria-labelledby="estante">
        <h2 id="estante" className="secao">Estante de platinas</h2>
        <ul className="estante">
          {p.estante.map((item, i) => (
            <motion.li
              key={item.nome}
              className={item.nova ? "estante__item estante__item--nova" : "estante__item"}
              initial={reduzir ? false : { opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: reduzir ? 0 : i * escalonamento, duration: duracao.transicao, ease: curva.saida }}
              whileHover={reduzir ? undefined : { y: -6, rotate: -1 }}
            >
              <div className="estante__capa" style={{ background: `linear-gradient(165deg, ${item.cor}, #0B0D12)` }}>
                <Emblema nivel="platina" tamanho={item.nova ? 48 : 32} brilho={item.nova} />
              </div>
              <strong>{item.nome}</strong>
              <span className={item.nova ? "destaque" : "discreto"}>{item.nova ? "Nova · " : ""}{item.data}</span>
            </motion.li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="conquistas">
        <h2 id="conquistas" className="secao">Conquistas</h2>
        <ul className="conquistas">
          {p.conquistas.map((c) => (
            <li key={c.titulo} className={c.feito ? "conquista conquista--feita" : "conquista"}>
              <strong>{c.titulo}</strong>
              <span>{c.detalhe}</span>
              {c.progresso !== undefined && (
                <span className="barra" aria-hidden="true">
                  <span className="barra__preenchida" style={{ transform: `scaleX(${c.progresso})` }} />
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="horas">
        <h2 id="horas" className="secao">Horas por jogo</h2>
        <ul className="horas">
          {p.horasPorJogo.map((h) => (
            <li key={h.nome}>
              <span>{h.nome}</span>
              <span className="barra" aria-hidden="true">
                <span className={h.platinado ? "barra__preenchida" : "barra__preenchida barra__preenchida--cinza"} style={{ transform: `scaleX(${h.horas / maxHoras})` }} />
              </span>
              <span className="discreto">{h.horas} h</span>
            </li>
          ))}
        </ul>
        <p className="discreto">Azul: platinado. Cinza: ainda na rota.</p>
      </section>
    </div>
  );
}
