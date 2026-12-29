"use client";

import { useEffect, useRef, useState } from "react";

import { buscarGuiaTrofeu } from "@/lib/api";
import type { EtapaRoteiro, GuiaTrofeu, Trofeu } from "@/lib/tipos";

import { CartaoTrofeu } from "./CartaoTrofeu";
import { EsperaPesquisa } from "./EsperaPesquisa";
import { Icone } from "./Icones";
import { ListaFontes, ListaVideos, temReferencias } from "./Referencias";
import { TextoDestaque } from "./TextoDestaque";

const ETAPAS_GUIA = [
  "Procurando guias em português…",
  "Lendo o que a comunidade descobriu…",
  "Separando locais e requisitos…",
  "Procurando vídeos…",
  "Escrevendo a página…",
];

export function Paragrafos({ texto }: { texto: string }) {
  return (
    <>
      {texto.split(/\n\s*\n/).filter(Boolean).map((p, i) => (
        <p key={i}>
          <TextoDestaque texto={p} />
        </p>
      ))}
    </>
  );
}

// Itens já pegos ficam marcados neste aparelho.
function useMarcados(chave: string) {
  const [marcados, setMarcados] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(chave) ?? "[]") as string[]);
    } catch {
      return new Set();
    }
  });
  function alternar(id: string) {
    const novo = new Set(marcados);
    if (!novo.delete(id)) novo.add(id);
    setMarcados(novo);
    try {
      localStorage.setItem(chave, JSON.stringify([...novo]));
    } catch {}
  }
  return [marcados, alternar] as const;
}

export function PaginaTrofeu({
  jogoId,
  trofeu,
  etapas,
  aoAbrir,
  aoVoltar,
}: {
  jogoId: string;
  trofeu: Trofeu;
  etapas: EtapaRoteiro[];
  aoAbrir: (id: number) => void;
  aoVoltar: () => void;
}) {
  const [guia, setGuia] = useState<GuiaTrofeu | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [vez, setVez] = useState(0);
  const [desde] = useState(() => Date.now());
  const topo = useRef<HTMLDivElement>(null);
  const [marcados, alternar] = useMarcados(`rp_itens_${jogoId}_${trofeu.id}`);

  useEffect(() => {
    let vivo = true;
    setErro(null);
    buscarGuiaTrofeu(jogoId, trofeu, () => vivo)
      .then((g) => vivo && setGuia(g))
      .catch((e: Error) => vivo && setErro(e.message));
    return () => {
      vivo = false;
    };
  }, [jogoId, trofeu, vez]);

  useEffect(() => {
    topo.current?.scrollIntoView?.({ block: "start" });
    topo.current?.focus({ preventScroll: true });
  }, []);

  const todos = etapas.flatMap((e) => e.trofeus);
  const etapa = etapas.find((e) => e.trofeus.some((t) => t.id === trofeu.id));
  const posicao = todos.findIndex((t) => t.id === trofeu.id);
  const anterior = todos[posicao - 1];
  const proximo = todos[posicao + 1];
  const juntos = (guia?.relacionados ?? []).map((id) => todos.find((t) => t.id === id)).filter((t): t is Trofeu => Boolean(t));

  return (
    <article className="pagina-trofeu" ref={topo} tabIndex={-1} aria-label={`Guia do troféu ${trofeu.nome}`}>
      <button type="button" className="botao pagina-trofeu__voltar" onClick={aoVoltar}>
        <Icone nome="seta" tamanho={18} />
        Voltar ao roteiro
      </button>

      <div className="pagina-trofeu__grade">
        <div className="pagina-trofeu__corpo">
          <CartaoTrofeu trofeu={{ ...trofeu, como: guia ? null : trofeu.como }} />

          {!guia && !erro && (
            <EsperaPesquisa
              titulo="O Especialista está escrevendo esta página…"
              detalhe="Na primeira vez leva de 1 a 3 min. Depois ela abre na hora, para todo mundo."
              desde={desde}
              etapas={ETAPAS_GUIA}
              intervalo={14}
            />
          )}
          {erro && (
            <div className="aviso-neutro" role="alert">
              <span>{erro}</span>
              <button type="button" className="botao botao--secundario" onClick={() => setVez((v) => v + 1)}>
                Tentar de novo
              </button>
            </div>
          )}

          {guia && (
            <>
              <p className="pagina-trofeu__resumo">
                <TextoDestaque texto={guia.resumo} />
              </p>
              {(guia.tempo || guia.quando || guia.dificuldade) && (
                <dl className="pagina-trofeu__fatos">
                  {guia.tempo && <div><dt>Tempo</dt><dd>{guia.tempo}</dd></div>}
                  {guia.dificuldade ? <div><dt>Dificuldade</dt><dd>{guia.dificuldade} de 10</dd></div> : null}
                  {guia.quando && <div><dt>Quando</dt><dd>{guia.quando}</dd></div>}
                </dl>
              )}
              {guia.avisos.map((a) => (
                <p key={a} className="perdivel" role="note">
                  <strong>Atenção</strong> <TextoDestaque texto={a} />
                </p>
              ))}
              <section className="pagina-trofeu__texto">
                <Paragrafos texto={guia.texto} />
              </section>
              {guia.passos.length > 0 && (
                <section>
                  <h3>Passo a passo</h3>
                  <ol className="pagina-trofeu__passos">
                    {guia.passos.map((p, i) => (
                      <li key={i}>
                        <span><TextoDestaque texto={p} /></span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
              {guia.listas.map((lista, l) => {
                const pegos = lista.itens.filter((_, i) => marcados.has(`${l}-${i}`)).length;
                return (
                  <section key={lista.titulo + l}>
                    <div className="pagina-trofeu__lista-topo">
                      <h3>{lista.titulo}</h3>
                      <span>
                        {pegos} de {lista.itens.length} marcados{lista.contagem ? `. Precisa de ${lista.contagem}` : ""}
                      </span>
                    </div>
                    <ul className="pagina-trofeu__itens">
                      {lista.itens.map((item, i) => (
                        <li key={i}>
                          <label>
                            <input type="checkbox" checked={marcados.has(`${l}-${i}`)} onChange={() => alternar(`${l}-${i}`)} />
                            <span>
                              <strong><TextoDestaque texto={item.nome} /></strong>
                              {item.onde && <span><TextoDestaque texto={item.onde} /></span>}
                              {item.nota && <small><TextoDestaque texto={item.nota} /></small>}
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
              {guia.dicas.length > 0 && (
                <section>
                  <h3>Para ganhar tempo</h3>
                  <ul className="dicas__lista">
                    {guia.dicas.map((d) => <li key={d}><TextoDestaque texto={d} /></li>)}
                  </ul>
                </section>
              )}
              {juntos.length > 0 && (
                <section>
                  <h3>Faça junto</h3>
                  <div className="pagina-trofeu__juntos">
                    {juntos.map((t) => (
                      <button key={t.id} type="button" className="chip" onClick={() => aoAbrir(t.id)}>{t.nome}</button>
                    ))}
                  </div>
                </section>
              )}
              {temReferencias(guia.fontes, guia.videos) && (
                <section className="referencias">
                  <ListaVideos videos={guia.videos} />
                  <ListaFontes fontes={guia.fontes} />
                </section>
              )}
            </>
          )}

          <nav className="pagina-trofeu__vizinhos" aria-label="Outros troféus">
            {anterior ? <button type="button" onClick={() => aoAbrir(anterior.id)}><small>Anterior</small>{anterior.nome}</button> : <span />}
            {proximo && <button type="button" onClick={() => aoAbrir(proximo.id)}><small>Próximo</small>{proximo.nome}</button>}
          </nav>
        </div>

        {etapa && (
          <nav className="indice" aria-label={`Troféus da etapa ${etapa.numero}`}>
            <h3>{etapa.titulo}</h3>
            <ul>
              {etapa.trofeus.map((t) => (
                <li key={t.id} data-nivel={t.nivel}>
                  <button type="button" aria-current={t.id === trofeu.id ? "true" : undefined} data-feito={t.conquistado || undefined} onClick={() => aoAbrir(t.id)}>
                    {t.nome}
                    {t.conquistado && <span className="sr-only"> (conquistado)</span>}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </article>
  );
}
