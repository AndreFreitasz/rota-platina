"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

import { curva, duracao, escalonamento } from "@/lib/movimento";
import type { Categoria, EtapaRoteiro, Fonte, Nivel, ResumoRoteiro, SecaoGuia, Video } from "@/lib/tipos";

import { CartaoTrofeu } from "./CartaoTrofeu";
import { Emblema } from "./Emblema";
import { Icone } from "./Icones";
import { Dicas, PainelResumo } from "./PainelResumo";
import { PaginaTrofeu, Paragrafos } from "./PaginaTrofeu";
import { ListaFontes, ListaVideos, temReferencias } from "./Referencias";

type Filtro = "faltam" | "todos";

// Cor de cada nível no trilho (a rota vai da pedra bruta ao diamante).
const COR_NIVEL: Record<Nivel, string> = {
  bronze: "var(--bronze-vivo)",
  prata: "var(--prata-viva)",
  ouro: "var(--ouro-vivo)",
  platina: "var(--platina-viva)",
};

const CATEGORIAS: [Categoria, string][] = [
  ["historia", "História"],
  ["secundaria", "Secundárias"],
  ["colecionavel", "Colecionáveis"],
  ["grind", "Repetição"],
  ["habilidade", "Habilidade"],
  ["online", "Online"],
  ["diversos", "Diversos"],
];

// O troféu aberto fica no endereço (#trofeu-12): o voltar do navegador volta ao roteiro.
function trofeuDoEndereco(): number | null {
  const m = /^#trofeu-(\d+)$/.exec(typeof location === "undefined" ? "" : location.hash);
  return m ? Number(m[1]) : null;
}

export function Roteiro({
  resumo,
  etapas,
  saber = [],
  fontes = [],
  videos = [],
  jogoId,
}: {
  resumo: ResumoRoteiro;
  etapas: EtapaRoteiro[];
  saber?: SecaoGuia[];
  fontes?: Fonte[];
  videos?: Video[];
  jogoId?: string;
}) {
  const todos = etapas.flatMap((e) => e.trofeus);
  const feitosNoTotal = todos.filter((t) => t.conquistado).length;
  const faltamNoTotal = todos.length - feitosNoTotal;
  // Abre na primeira etapa que ainda tem coisa a fazer.
  const [aberta, setAberta] = useState<number | null>(() => (etapas.find((e) => e.feitos < e.total) ?? etapas[0])?.numero ?? null);
  // Foco no que falta; sem nada conquistado (ou tudo feito) o filtro não faz sentido e some.
  const comFiltro = feitosNoTotal > 0 && faltamNoTotal > 0;
  const [filtro, setFiltro] = useState<Filtro>("faltam");
  const filtroAtivo: Filtro = comFiltro ? filtro : "todos";
  const reduzir = useReducedMotion();
  const [categoria, setCategoria] = useState<Categoria | null>(null);
  const presentes = CATEGORIAS.filter(([c]) => todos.some((t) => t.categoria === c));
  const [idAberto, setIdAberto] = useState<number | null>(trofeuDoEndereco);
  useEffect(() => {
    const ler = () => setIdAberto(trofeuDoEndereco());
    window.addEventListener("popstate", ler);
    return () => window.removeEventListener("popstate", ler);
  }, []);
  function abrirTrofeu(id: number | null) {
    history.pushState(null, "", id === null ? location.pathname + location.search : `#trofeu-${id}`);
    setIdAberto(id);
  }
  const trofeuAberto = jogoId && idAberto !== null ? todos.find((t) => t.id === idAberto) : undefined;
  if (jogoId && trofeuAberto) {
    return (
      <section className="roteiro">
        <PaginaTrofeu key={trofeuAberto.id} jogoId={jogoId} trofeu={trofeuAberto} etapas={etapas} aoAbrir={abrirTrofeu} aoVoltar={() => abrirTrofeu(null)} />
      </section>
    );
  }

  return (
    <section className="roteiro" aria-labelledby="titulo-roteiro">
      <header className="roteiro__topo">
        <h2 id="titulo-roteiro">Roteiro da platina</h2>
        <p>
          {etapas.length} {etapas.length === 1 ? "etapa" : "etapas"} até a platina. Abra uma etapa para ver cada troféu e o que fazer para conquistar.
        </p>
      </header>

      {/* Celular: tudo em uma coluna. A partir de 1200 px, resumo, dicas e fontes vão para a lateral. */}
      <PainelResumo resumo={resumo} etapas={etapas} />
      <Dicas dicas={resumo.dicas} />

      {saber.length > 0 && (
        <section className="saber" aria-labelledby="titulo-saber">
          <h3 id="titulo-saber">O que saber antes</h3>
          {saber.map((s, i) => (
            <details key={s.titulo} open={i === 0}>
              <summary>{s.titulo}</summary>
              <Paragrafos texto={s.texto} />
            </details>
          ))}
        </section>
      )}

      <div className="roteiro__principal">
        <div className="roteiro__barra">
          <h3>Etapas</h3>
          {comFiltro && (
            <div className="filtro" role="group" aria-label="Mostrar troféus">
              <button type="button" className="filtro__item" aria-pressed={filtroAtivo === "faltam"} onClick={() => setFiltro("faltam")}>
                Faltam <span>{faltamNoTotal}</span>
              </button>
              <button type="button" className="filtro__item" aria-pressed={filtroAtivo === "todos"} onClick={() => setFiltro("todos")}>
                Todos <span>{todos.length}</span>
              </button>
            </div>
          )}
        </div>

        {presentes.length > 1 && (
          <div className="chips" role="group" aria-label="Tipo de troféu">
            {presentes.map(([c, nome]) => (
              <button key={c} type="button" className="chip" aria-pressed={categoria === c} onClick={() => setCategoria(categoria === c ? null : c)}>
                {nome}
              </button>
            ))}
          </div>
        )}

        {etapas.length === 0 ? (
          <div className="cartao vazio">
            <h3>Sem etapas ainda</h3>
            <p className="discreto">O roteiro deste jogo ainda não tem etapas. Pergunte ao Especialista, na aba Agora, por onde começar.</p>
          </div>
        ) : (
          <ol className="roteiro__etapas">
            {etapas.map((etapa, i) => {
              const aberto = aberta === etapa.numero;
              const completa = etapa.total > 0 && etapa.feitos >= etapa.total;
              const proxima = etapas[i + 1];
              const perdiveis = etapa.trofeus.filter((t) => t.perdivel && !t.conquistado).length;
              const doTipo = categoria ? etapa.trofeus.filter((t) => t.categoria === categoria) : etapa.trofeus;
              if (categoria && doTipo.length === 0) return null;
              const visiveis = filtroAtivo === "faltam" ? doTipo.filter((t) => !t.conquistado) : doTipo;
              const escondidos = doTipo.length - visiveis.length;
              const fracao = etapa.total > 0 ? etapa.feitos / etapa.total : 0;
              return (
                <li key={etapa.numero} className={completa ? "etapa etapa--completa" : "etapa"} data-nivel={etapa.nivel}>
                  <div className="etapa__trilho">
                    <span className="etapa__marco">
                      <Emblema nivel={etapa.nivel} tamanho={24} />
                      {completa && (
                        <span className="etapa__marco-check">
                          <Icone nome="check" tamanho={14} />
                        </span>
                      )}
                    </span>
                    {proxima && (
                      <span
                        className={completa ? "etapa__linha etapa__linha--feita" : "etapa__linha"}
                        style={{ "--de": COR_NIVEL[etapa.nivel], "--para": COR_NIVEL[proxima.nivel] } as React.CSSProperties}
                      />
                    )}
                  </div>
                  <div className={aberto ? "etapa__cartao etapa__cartao--aberto" : "etapa__cartao"}>
                    <h3 className="etapa__h">
                      <button
                        type="button"
                        className="etapa__cabeca"
                        aria-expanded={aberto}
                        aria-controls={`etapa-${etapa.numero}`}
                        onClick={() => setAberta(aberto ? null : etapa.numero)}
                      >
                        <span className="etapa__linha1">
                          <span className="etapa__rotulo">
                            Etapa {etapa.numero} · {etapa.feitos} de {etapa.total}
                          </span>
                          {completa && (
                            <span className="etapa__concluida">
                              <Icone nome="check" tamanho={14} />
                              Concluída
                            </span>
                          )}
                          <motion.span
                            className="etapa__seta"
                            aria-hidden="true"
                            animate={{ rotate: aberto ? 180 : 0 }}
                            transition={{ duration: reduzir ? 0 : duracao.micro, ease: curva.saida }}
                          >
                            <Icone nome="seta" tamanho={20} />
                          </motion.span>
                        </span>
                        <span className="etapa__titulo">{etapa.titulo}</span>
                        {(etapa.horas || etapa.onde || perdiveis > 0) && (
                          <span className="etapa__chips">
                            {etapa.horas && (
                              <span className="chip-info">
                                <Icone nome="relogio" tamanho={14} />
                                {etapa.horas}
                              </span>
                            )}
                            {etapa.onde && (
                              <span className="chip-info">
                                <Icone nome="local" tamanho={14} />
                                {etapa.onde}
                              </span>
                            )}
                            {perdiveis > 0 && (
                              <span className="chip-info chip-info--perdivel">
                                <Icone nome="alerta" tamanho={14} />
                                {perdiveis} {perdiveis === 1 ? "perdível" : "perdíveis"}
                              </span>
                            )}
                          </span>
                        )}
                        {/* Rota avançando, uma etapa por vez: depois que a aba assenta, logo atrás da rota do
                            painel, de cima para baixo (no máximo 8 em sequência). */}
                        <span className="barra etapa__barra" aria-hidden="true">
                          <motion.span
                            className="barra__preenchida"
                            initial={{ scaleX: reduzir ? fracao : 0 }}
                            animate={{ scaleX: fracao }}
                            transition={{
                              delay: reduzir ? 0 : duracao.transicao + (Math.min(i, 7) + 1) * escalonamento,
                              duration: reduzir ? 0 : duracao.rota,
                              ease: curva.saida,
                            }}
                          />
                        </span>
                      </button>
                    </h3>
                    <AnimatePresence initial={false}>
                      {aberto && (
                        <motion.div
                          id={`etapa-${etapa.numero}`}
                          className="etapa__corpo"
                          initial={reduzir ? false : { height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={reduzir ? undefined : { height: 0, opacity: 0 }}
                          transition={{ duration: reduzir ? 0 : duracao.transicao, ease: curva.saida }}
                        >
                          <div className="etapa__conteudo">
                            {etapa.descricao && (
                              <div className="etapa__descricao">
                                <Paragrafos texto={etapa.descricao} />
                              </div>
                            )}
                            {visiveis.length > 0 ? (
                              <ul className="trofeus-lista">
                                {visiveis.map((t, j) => (
                                  <motion.li
                                    key={t.id}
                                    initial={reduzir ? false : { opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{
                                      delay: reduzir ? 0 : Math.min(j, 7) * escalonamento,
                                      duration: reduzir ? 0 : duracao.transicao,
                                      ease: curva.saida,
                                    }}
                                  >
                                    <CartaoTrofeu trofeu={t} aoAbrir={jogoId ? () => abrirTrofeu(t.id) : undefined} />
                                  </motion.li>
                                ))}
                              </ul>
                            ) : (
                              etapa.trofeus.length > 0 && (
                                <p className="etapa__tudo-feito">
                                  <Icone nome="check" tamanho={18} />
                                  Tudo feito nesta etapa.
                                </p>
                              )
                            )}
                            {escondidos > 0 && (
                              <button type="button" className="link-botao etapa__ver-feitos" onClick={() => setFiltro("todos")}>
                                Ver {escondidos === 1 ? "o conquistado" : `os ${escondidos} conquistados`}
                              </button>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {temReferencias(fontes, videos) && (
        <section className="referencias" aria-labelledby="titulo-referencias">
          <h3 id="titulo-referencias" className="referencias__cabeca">
            Para ir mais fundo
          </h3>
          <p className="referencias__sub">Guias e vídeos que o Especialista usou para montar este roteiro.</p>
          <ListaVideos videos={videos} />
          <ListaFontes fontes={fontes} />
        </section>
      )}
    </section>
  );
}
