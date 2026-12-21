"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { AnelProgresso } from "@/components/AnelProgresso";
import { Especialista } from "@/components/Especialista";
import { Roteiro } from "@/components/Roteiro";
import { buscarProximoPasso } from "@/lib/api";
import { jogosExemplo, resumoExemplo, roteiroExemplo } from "@/lib/exemplo";
import { curva, duracao, mola } from "@/lib/movimento";
import { useVoz } from "@/lib/useVoz";
import type { ProximoPasso } from "@/lib/tipos";

type Aba = "agora" | "roteiro";

function Guia() {
  const params = useSearchParams();
  const jogo = jogosExemplo.find((j) => j.id === params.get("id")) ?? jogosExemplo[0];
  const [aba, setAba] = useState<Aba>("agora");
  const [indice, setIndice] = useState(0);
  const [capitulo, setCapitulo] = useState<string | undefined>();
  const [passo, setPasso] = useState<ProximoPasso | null>(null);
  const [resposta, setResposta] = useState<string | null>(null);
  const reduzir = useReducedMotion();
  const voz = useVoz();

  useEffect(() => {
    buscarProximoPasso({ onlineId: "AndreTeste", jogoId: jogo.id, capitulo, indiceExemplo: indice })
      .then(setPasso)
      .catch((e: Error) => setResposta(e.message));
  }, [jogo.id, capitulo, indice]);

  async function perguntar(texto: string, porVoz: boolean) {
    try {
      const r = await buscarProximoPasso({ onlineId: "AndreTeste", jogoId: jogo.id, capitulo, pergunta: texto });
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
          <p className="discreto">Capítulo 5 de 8 · faltam uns 9 h</p>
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
            <Roteiro resumo={resumoExemplo} etapas={roteiroExemplo} />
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
