"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { AnelProgresso } from "@/components/AnelProgresso";
import { Especialista } from "@/components/Especialista";
import { Roteiro } from "@/components/Roteiro";
import { buscarJogos, buscarProximoPasso, buscarRoteiro, usandoExemplo } from "@/lib/api";
import { curva, duracao, mola } from "@/lib/movimento";
import { useVoz } from "@/lib/useVoz";
import type { EtapaRoteiro, Jogo, ProximoPasso, ResumoRoteiro } from "@/lib/tipos";

type Aba = "agora" | "roteiro";

function Guia() {
  const params = useSearchParams();
  const [jogos, setJogos] = useState<Jogo[] | null>(null);
  const [erroJogos, setErroJogos] = useState<string | null>(null);

  useEffect(() => {
    buscarJogos().then(setJogos).catch((e: Error) => setErroJogos(e.message));
  }, []);

  if (erroJogos) return <p className="aviso" role="alert">{erroJogos}</p>;
  if (!jogos) return <div className="cartao cartao--carregando" aria-busy="true" aria-label="Carregando o guia" />;
  const jogo = jogos.find((j) => j.id === params.get("id")) ?? jogos[0];
  if (!jogo) {
    return (
      <div className="cartao vazio">
        <h2>Nenhum jogo para guiar ainda</h2>
        <p className="discreto">Assim que você ganhar troféus num jogo, o guia dele aparece aqui.</p>
      </div>
    );
  }
  return <GuiaDoJogo key={jogo.id} jogo={jogo} />;
}

function GuiaDoJogo({ jogo }: { jogo: Jogo }) {
  const [aba, setAba] = useState<Aba>("agora");
  const [indice, setIndice] = useState(0);
  const [capitulo, setCapitulo] = useState<string | undefined>();
  const [passo, setPasso] = useState<ProximoPasso | null>(null);
  const [resposta, setResposta] = useState<string | null>(null);
  const reduzir = useReducedMotion();
  const voz = useVoz();

  const [roteiro, setRoteiro] = useState<{ resumo: ResumoRoteiro; etapas: EtapaRoteiro[] } | null>(null);
  const [erroRoteiro, setErroRoteiro] = useState<string | null>(null);

  useEffect(() => {
    buscarProximoPasso({ jogoId: jogo.id, capitulo, indiceExemplo: indice })
      .then(setPasso)
      .catch((e: Error) => setResposta(e.message));
  }, [jogo.id, capitulo, indice]);

  // O roteiro custa uma chamada à IA: só é pedido quando a aba abre pela primeira vez.
  useEffect(() => {
    if (aba !== "roteiro" || roteiro || erroRoteiro) return;
    buscarRoteiro(jogo.id).then(setRoteiro).catch((e: Error) => setErroRoteiro(e.message));
  }, [aba, jogo.id, roteiro, erroRoteiro]);

  async function perguntar(texto: string, porVoz: boolean) {
    try {
      const r = await buscarProximoPasso({ jogoId: jogo.id, capitulo, pergunta: texto });
      const fala = `${r.titulo}. ${r.detalhe}`;
      setResposta(fala);
      if (porVoz) voz.falar(fala);
    } catch (e) {
      setResposta((e as Error).message);
    }
  }

  const feitos = jogo.conquistados.bronze + jogo.conquistados.prata + jogo.conquistados.ouro + jogo.conquistados.platina;
  const total = jogo.total.bronze + jogo.total.prata + jogo.total.ouro + jogo.total.platina;

  return (
    <div className="pagina guia">
      <div className="guia__topo">
        <AnelProgresso porcentagem={jogo.progresso} feitos={feitos} total={total} />
        <div>
          <span className={jogo.guia_completo ? "selo selo--platina" : "selo"}>{jogo.guia_completo ? "Guia completo" : "Guia geral da IA"}</span>
          <h1>{jogo.nome}</h1>
          <p className="discreto">{usandoExemplo ? "Capítulo 5 de 8 · faltam uns 9 h" : `${feitos} de ${total} troféus${jogo.plataforma ? ` · ${jogo.plataforma}` : ""}`}</p>
        </div>
      </div>

      <div className="abas" role="tablist" aria-label="Modo do guia">
        {(["agora", "roteiro"] as Aba[]).map((a) => (
          <button key={a} role="tab" type="button" aria-selected={aba === a} className="abas__item" onClick={() => setAba(a)}>
            {aba === a && <motion.span layoutId="aba-ativa" className="abas__fundo" transition={reduzir ? { duration: 0 } : mola} />}
            <span>{a === "agora" ? "Agora" : "Roteiro"}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={aba}
          role="tabpanel"
          initial={reduzir ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduzir ? undefined : { opacity: 0, y: -8 }}
          transition={{ duration: reduzir ? 0 : duracao.transicao, ease: curva.saida }}
          className="guia__painel"
        >
          {aba === "agora" ? (
            <div className="guia__agora">
              {/* A rota andando: o passo feito sai pela esquerda e o próximo chega pela direita. */}
              <AnimatePresence mode="wait" initial={false}>
                {passo && (
                  <motion.article
                    key={passo.titulo}
                    className="cartao passo"
                    initial={reduzir ? false : { opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={reduzir ? undefined : { opacity: 0, x: -24 }}
                    transition={{ duration: reduzir ? 0 : duracao.transicao, ease: curva.saida }}
                  >
                    <small className="rotulo">Próximo passo</small>
                    <h2>{passo.titulo}</h2>
                    <p>{passo.detalhe}</p>
                    <motion.button
                      type="button"
                      className="botao botao--claro"
                      whileTap={reduzir ? undefined : { scale: 0.97 }}
                      transition={{ duration: duracao.micro }}
                      onClick={() => { setIndice((i) => i + 1); setResposta(null); }}
                    >
                      Marcar como feito
                    </motion.button>
                  </motion.article>
                )}
              </AnimatePresence>
              {passo?.pontos_de_atencao.map((p) => (
                <p key={p} className="perdivel" role="note">
                  <strong>Atenção</strong> {p}
                </p>
              ))}
              <Especialista
                pergunta={capitulo ? null : passo?.pergunta}
                resposta={resposta}
                aoEscolherCapitulo={setCapitulo}
                aoPerguntar={perguntar}
              />
              <Link href="/platina/" className="discreto link">Ver a prévia da celebração da platina</Link>
            </div>
          ) : (
            roteiro ? (
              <Roteiro resumo={roteiro.resumo} etapas={roteiro.etapas} />
            ) : erroRoteiro ? (
              <p className="aviso" role="alert">{erroRoteiro}</p>
            ) : (
              <div className="cartao cartao--carregando" aria-busy="true" aria-label="Montando o roteiro" />
            )
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default function PaginaJogo() {
  return (
    <Suspense>
      <Guia />
    </Suspense>
  );
}
