"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

import { AvisoTrofeusNovos, ProgressoPasso, textoTrofeusNovos } from "@/components/AvisoPasso";
import { falaDaResposta } from "@/components/CartaoResposta";
import { Especialista, turnosDaConversa, useConversa } from "@/components/Especialista";
import { CartaoTrofeu } from "@/components/CartaoTrofeu";
import { HeroiDoJogo } from "@/components/HeroiDoJogo";
import { ETAPAS_PASSO, ETAPAS_ROTEIRO, EsperaPesquisa } from "@/components/EsperaPesquisa";
import { Roteiro } from "@/components/Roteiro";
import {
  ErroDaApi,
  buscarJogoPeloTitulo,
  buscarJogos,
  buscarMeta,
  buscarProximoPasso,
  buscarRoteiro,
  buscarTrofeus,
  lembrarPasso,
  marcarPassoFeito,
  passoGuardado,
  perguntarAoEspecialista,
} from "@/lib/api";
import { curva, duracao, mola } from "@/lib/movimento";
import { estiloDoTema } from "@/lib/temas";
import { useVoz } from "@/lib/useVoz";
import type { Jogo, JogoDetalhe, MetaJogo, ProximoPasso, RoteiroCompleto, Trofeu } from "@/lib/tipos";
import { TextoDestaque, semMarcas } from "@/components/TextoDestaque";

type Aba = "agora" | "roteiro";

function Guia() {
  const params = useSearchParams();
  const titulo = params.get("titulo");
  if (titulo) return <GuiaPeloTitulo key={titulo} titulo={titulo} />;
  return <GuiaDaBiblioteca id={params.get("id")} />;
}

function GuiaDaBiblioteca({ id }: { id: string | null }) {
  const [jogos, setJogos] = useState<Jogo[] | null>(null);
  const [erroJogos, setErroJogos] = useState<string | null>(null);

  useEffect(() => {
    buscarJogos()
      .then(setJogos)
      .catch((e: Error) => setErroJogos(e.message));
  }, []);

  if (erroJogos)
    return (
      <p className="aviso-erro" role="alert">
        {erroJogos}
      </p>
    );
  if (!jogos) return <div className="cartao cartao--carregando guia__carregando" aria-busy="true" aria-label="Carregando o guia" />;
  // Com id, abre exatamente esse jogo (nunca outro no lugar). Sem id, o jogo mais recente.
  const jogo = id ? jogos.find((j) => j.id === id) : jogos[0];
  if (!jogo) {
    return (
      <div className="cartao vazio">
        <h2>{id ? "Esse jogo não está na sua biblioteca" : "Nenhum jogo para guiar ainda"}</h2>
        <p className="discreto">
          {id ? "Procure pelo nome para abrir o guia dele." : "Assim que você ganhar troféus num jogo, o guia dele aparece aqui. Ou busque qualquer jogo."}
        </p>
        <Link href="/buscar/" className="botao">
          Buscar um jogo
        </Link>
      </div>
    );
  }
  return <GuiaDoJogo key={jogo.id} jogo={jogo} />;
}

function GuiaPeloTitulo({ titulo }: { titulo: string }) {
  const [detalhe, setDetalhe] = useState<JogoDetalhe | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    buscarJogoPeloTitulo(titulo)
      .then(setDetalhe)
      .catch((e: Error) => setErro(e.message));
  }, [titulo]);

  if (erro) {
    return (
      <div className="cartao vazio">
        <h2>Não deu para abrir esse jogo</h2>
        <p className="discreto">{erro}</p>
        <Link href="/buscar/" className="botao">
          Buscar outro jogo
        </Link>
      </div>
    );
  }
  if (!detalhe) return <div className="cartao cartao--carregando guia__carregando" aria-busy="true" aria-label="Buscando o jogo na PSN" />;
  return (
    <GuiaDoJogo key={detalhe.jogo.id} jogo={detalhe.jogo} metaInicial={detalhe.meta} trofeus={detalhe.trofeus} foraDaBiblioteca={!detalhe.na_biblioteca} />
  );
}

function metaDoJogo(jogo: Jogo): MetaJogo | null {
  if (!jogo.tema && !jogo.capa && !jogo.fundo) return null;
  return {
    jogo_id: jogo.id,
    titulo_id: jogo.titulo_id,
    nome: jogo.nome,
    capa: jogo.capa ?? jogo.icone,
    fundo: jogo.fundo,
    tema: jogo.tema ?? "padrao",
    cor_base: jogo.cor_base ?? "#141824",
    cor_destaque: jogo.cor_destaque ?? "#8ec2ff",
    generos: [],
  };
}

function GuiaDoJogo({
  jogo,
  metaInicial,
  trofeus,
  foraDaBiblioteca = false,
}: {
  jogo: Jogo;
  metaInicial?: MetaJogo;
  trofeus?: Trofeu[];
  foraDaBiblioteca?: boolean;
}) {
  const [aba, setAba] = useState<Aba>(() => (typeof location !== "undefined" && location.hash.startsWith("#trofeu-") ? "roteiro" : "agora"));
  const [meta, setMeta] = useState<MetaJogo | null>(metaInicial ?? metaDoJogo(jogo));
  const [capitulo, setCapitulo] = useState<string | undefined>();
  // Cada pedido do próximo passo. "novo" só em "Marcar como feito" (pede outro passo à IA mesmo sem troféu
  // novo); "feitos" conta os passos marcados nesta visita (no modo demonstração escolhe o passo de exemplo).
  const [pedidoPasso, setPedidoPasso] = useState({ vez: 0, novo: false, feitos: 0 });
  // O último passo guardado neste aparelho aparece na hora; a API confere os troféus na PSN logo em seguida.
  const [passo, setPasso] = useState<ProximoPasso | null>(() => passoGuardado(jogo.id));
  // Troféus ganhos na PSN desde o passo anterior (só da resposta desta visita, nunca do que ficou guardado).
  const [trofeusNovos, setTrofeusNovos] = useState<string[]>([]);
  // Troféus do jogo, para mostrar o troféu que o próximo passo busca (nome, descrição, ícone e progresso).
  const [listaTrofeus, setListaTrofeus] = useState<Trofeu[] | null>(trofeus ?? null);
  useEffect(() => {
    if (passo?.trofeu_id == null || listaTrofeus) return;
    buscarTrofeus(jogo.id).then(setListaTrofeus).catch(() => undefined);
  }, [passo?.trofeu_id, listaTrofeus, jogo.id]);
  const trofeuDoPasso = passo?.trofeu_id != null ? listaTrofeus?.find((t) => t.id === passo.trofeu_id) : undefined;
  // Troféu já conquistado nunca aparece como alvo do passo (nem se acabou de chegar na lista de novos).
  const trofeuAlvo = trofeuDoPasso && !trofeuDoPasso.conquistado && !trofeusNovos.includes(trofeuDoPasso.nome) ? trofeuDoPasso : undefined;
  // "conferindo": abrir o guia (a API só chama a IA se os troféus mudaram). "refazendo": a IA vai montar outro.
  const [carregandoPasso, setCarregandoPasso] = useState<"conferindo" | "refazendo" | null>(null);
  const [erroPasso, setErroPasso] = useState<string | null>(null);
  const tituloPasso = useRef<HTMLHeadingElement>(null);
  const reduzir = useReducedMotion();
  const voz = useVoz();

  // Especialista: conversa da sessão (mais antiga primeiro), a pergunta em pesquisa e o último erro.
  const conversa = useConversa(jogo.id);
  const [pendente, setPendente] = useState<{ pergunta: string; desde: number } | null>(null);
  const [falha, setFalha] = useState<{ pergunta: string; porVoz: boolean; mensagem: string } | null>(null);
  const perguntando = useRef(false);

  const [roteiro, setRoteiro] = useState<RoteiroCompleto | null>(null);
  const [erroRoteiro, setErroRoteiro] = useState<ErroRoteiro | null>(null);
  // Fora da biblioteca o roteiro só é montado quando a pessoa pede (gasta 1 dos roteiros novos do dia).
  const [roteiroPedido, setRoteiroPedido] = useState(!foraDaBiblioteca);
  const [roteiroDesde, setRoteiroDesde] = useState<number | null>(null);
  // Trava: trocar de aba durante a montagem (vários minutos) não dispara outro pedido.
  const buscandoRoteiro = useRef(false);

  // Arte e tema do jogo: chegam com a lista; se ainda não, buscamos uma vez.
  useEffect(() => {
    if (meta?.tema && meta.tema !== "padrao") return;
    buscarMeta(jogo.id)
      .then(setMeta)
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir o jogo
  }, [jogo.id]);

  // Ao abrir, sempre pergunta à API, sem "novo": o servidor guarda o passo de cada jogo e só chama a IA
  // quando os troféus conquistados mudaram na PSN (aí devolve trofeus_novos). Enquanto isso, fica na tela
  // o passo guardado neste aparelho. "Marcar como feito" e o capítulo pedem um passo novo de propósito.
  useEffect(() => {
    if (foraDaBiblioteca) return; // sem progresso para guiar: a tela mostra a 1ª etapa do roteiro
    let vivo = true;
    const { novo, feitos } = pedidoPasso;
    setCarregandoPasso(novo || capitulo ? "refazendo" : "conferindo");
    setErroPasso(null);
    buscarProximoPasso({ jogoId: jogo.id, capitulo, indiceExemplo: feitos, ...(novo ? { novo: true } : {}) })
      .then((p) => {
        if (!vivo) return;
        const novos = (p.trofeus_novos ?? []).filter(Boolean);
        // Guardado sem a lista de novos: o aviso vale para esta visita, não para a próxima.
        lembrarPasso(jogo.id, { ...p, trofeus_novos: [] });
        setPasso(p);
        setTrofeusNovos(novos);
        // Troféu novo na PSN: a lista local ficou velha (o alvo do passo pode já estar conquistado).
        if (novos.length) buscarTrofeus(jogo.id).then(setListaTrofeus).catch(() => undefined);
      })
      .catch((e: Error) => vivo && setErroPasso(e.message))
      .finally(() => vivo && setCarregandoPasso(null));
    return () => {
      vivo = false;
    };
  }, [jogo.id, capitulo, pedidoPasso, foraDaBiblioteca]);

  // O roteiro é pedido uma vez: na biblioteca, quando a aba Roteiro abre; fora dela, no botão
  // "Montar o roteiro". Depois fica guardado no servidor e volta na hora.
  useEffect(() => {
    const quer = foraDaBiblioteca ? roteiroPedido : aba === "roteiro";
    if (!quer || roteiro || erroRoteiro || buscandoRoteiro.current) return;
    buscandoRoteiro.current = true;
    setRoteiroDesde(Date.now());
    buscarRoteiro(jogo.id, trofeus)
      .then(setRoteiro)
      .catch((e: Error) => setErroRoteiro({ mensagem: e.message, status: e instanceof ErroDaApi ? e.status : 0 }))
      .finally(() => {
        buscandoRoteiro.current = false;
      });
  }, [aba, jogo.id, roteiro, erroRoteiro, trofeus, foraDaBiblioteca, roteiroPedido]);

  function marcarFeito() {
    if (passo) marcarPassoFeito(jogo.id, passo.titulo);
    setTrofeusNovos([]);
    setPedidoPasso((p) => ({ vez: p.vez + 1, novo: true, feitos: p.feitos + 1 }));
  }

  // Repete o último pedido do mesmo jeito (conferir ou refazer).
  function tentarPassoDeNovo() {
    setPedidoPasso((p) => ({ ...p, vez: p.vez + 1 }));
  }

  // Pergunta livre: a API pesquisa em guias e no YouTube (20 s a 2 min). Uma por vez.
  // Os turnos anteriores vão junto, para a IA entender continuações ("e depois?").
  async function perguntar(texto: string, porVoz: boolean) {
    if (perguntando.current) return;
    perguntando.current = true;
    setPendente({ pergunta: texto, desde: Date.now() });
    setFalha(null);
    try {
      const r = await perguntarAoEspecialista({ jogoId: jogo.id, pergunta: texto, capitulo, conversa: turnosDaConversa(conversa.itens) });
      conversa.adicionar(texto, r);
      if (porVoz) voz.falar(falaDaResposta(r));
    } catch (e) {
      setFalha({ pergunta: texto, porVoz, mensagem: (e as Error).message });
    } finally {
      perguntando.current = false;
      setPendente(null);
    }
  }

  const esperaRoteiro = (
    <EsperaPesquisa
      titulo="Pesquisando guias e montando o roteiro até a platina…"
      detalhe="Na primeira vez leva de 1 a 3 min. Depois o roteiro fica guardado e abre na hora."
      desde={roteiroDesde}
      etapas={ETAPAS_ROTEIRO}
      intervalo={12}
    />
  );
  const montarRoteiro = (
    <article className="cartao passo">
      <small className="rotulo">Por onde começar</small>
      <h2>Monte o roteiro até a platina</h2>
      <p>O Especialista pesquisa guias e vídeos e separa os troféus em etapas, com o que fazer em cada um.</p>
      <button type="button" className="botao botao--claro" onClick={() => setRoteiroPedido(true)}>
        Montar o roteiro
      </button>
      <p className="discreto">Usa 1 dos 5 roteiros novos de hoje. Se este jogo já tiver roteiro, ele abre na hora, sem gastar nada.</p>
    </article>
  );
  const falhaRoteiro = erroRoteiro && <AvisoRoteiro erro={erroRoteiro} aoTentar={() => setErroRoteiro(null)} />;

  const feitos = jogo.conquistados.bronze + jogo.conquistados.prata + jogo.conquistados.ouro + jogo.conquistados.platina;
  const total = jogo.total.bronze + jogo.total.prata + jogo.total.ouro + jogo.total.platina || trofeus?.length || 0;

  return (
    <div className="pagina guia" style={estiloDoTema(meta?.tema, meta?.cor_base, meta?.cor_destaque)}>
      <HeroiDoJogo jogo={jogo} meta={meta} feitos={feitos} total={total} foraDaBiblioteca={foraDaBiblioteca} />

      {/* As abas grudam no topo ao rolar, com o fundo do tema (opaco: nada de desfoque sobre a arte). */}
      <div className="guia__abas">
        <div className="abas" role="tablist" aria-label="Modo do guia">
          {(["agora", "roteiro"] as Aba[]).map((a) => (
            <button key={a} role="tab" type="button" aria-selected={aba === a} className="abas__item" onClick={() => setAba(a)}>
              {aba === a && <motion.span layoutId="aba-ativa" className="abas__fundo" transition={reduzir ? { duration: 0 } : mola} />}
              <span>{a === "agora" ? "Agora" : "Roteiro"}</span>
            </button>
          ))}
        </div>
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
              {/* No desktop, o próximo passo fica fixo à esquerda enquanto a resposta do Especialista rola à direita. */}
              <div className="guia__passo">
                {/* A rota andando: o passo feito sai pela esquerda e o próximo chega pela direita. */}
                {foraDaBiblioteca &&
                  (roteiro ? (
                    <article className="cartao passo">
                      <small className="rotulo">Por onde começar</small>
                      <h2>{roteiro.etapas[0]?.titulo ?? "Roteiro pronto"}</h2>
                      {roteiro.etapas[0] && <p>{roteiro.etapas[0].descricao}</p>}
                      <button type="button" className="botao botao--claro" onClick={() => setAba("roteiro")}>
                        Ver o roteiro completo
                      </button>
                    </article>
                  ) : erroRoteiro ? (
                    falhaRoteiro
                  ) : roteiroPedido ? (
                    esperaRoteiro
                  ) : (
                    montarRoteiro
                  ))}
                {!foraDaBiblioteca && (
                  <>
                    {/* Com um passo na tela, conferir ou refazer não apaga nada: só a frase pequena aqui em cima.
                        A espera grande só aparece quando ainda não há passo nenhum. */}
                    <AnimatePresence initial={false}>
                      {passo && carregandoPasso && <ProgressoPasso key="progresso" modo={carregandoPasso} />}
                    </AnimatePresence>
                    <AnimatePresence initial={false}>
                      {trofeusNovos.length > 0 && !carregandoPasso && (
                        <AvisoTrofeusNovos
                          key="novos"
                          nomes={trofeusNovos}
                          aoFechar={() => {
                            setTrofeusNovos([]);
                            requestAnimationFrame(() => tituloPasso.current?.focus()); // o foco não se perde com o aviso
                          }}
                        />
                      )}
                    </AnimatePresence>
                    {/* Anúncio para leitor de tela (a tela já mostra o aviso). */}
                    <p className="sr-only" role="status">
                      {trofeusNovos.length > 0 && !carregandoPasso ? `${textoTrofeusNovos(trofeusNovos)} Seu próximo passo foi atualizado.` : ""}
                    </p>
                  </>
                )}
                <AnimatePresence mode="wait" initial={false}>
                  {foraDaBiblioteca ? null : passo ? (
                    <motion.article
                      key={passo.titulo}
                      className="cartao passo"
                      aria-busy={carregandoPasso === "refazendo" || undefined}
                      initial={reduzir ? false : { opacity: 0, x: 24 }}
                      // Refazendo: o passo feito fica um pouco apagado até o próximo chegar (só opacidade).
                      animate={{ opacity: carregandoPasso === "refazendo" ? 0.6 : 1, x: 0 }}
                      exit={reduzir ? undefined : { opacity: 0, x: -24 }}
                      transition={{ duration: reduzir ? 0 : duracao.transicao, ease: curva.saida }}
                    >
                      {trofeuAlvo && (
                        <div className="passo__trofeu">
                          <small className="rotulo">Troféu deste passo</small>
                          <CartaoTrofeu trofeu={{ ...trofeuAlvo, como: null }} />
                        </div>
                      )}
                      <small className="rotulo">Próximo passo</small>
                      <h2 ref={tituloPasso} tabIndex={-1}>
                        {semMarcas(passo.titulo)}
                      </h2>
                      <p>
                        <TextoDestaque texto={passo.detalhe} />
                      </p>
                      <motion.button
                        type="button"
                        className="botao botao--claro"
                        disabled={carregandoPasso === "refazendo"}
                        whileTap={reduzir ? undefined : { scale: 0.97 }}
                        transition={{ duration: duracao.micro }}
                        onClick={marcarFeito}
                      >
                        Marcar como feito
                      </motion.button>
                    </motion.article>
                  ) : carregandoPasso ? (
                    <motion.div
                      key="pensando"
                      initial={reduzir ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={reduzir ? undefined : { opacity: 0 }}
                      transition={{ duration: reduzir ? 0 : duracao.micro, ease: curva.saida }}
                    >
                      <EsperaPesquisa
                        titulo="O Especialista está montando seu próximo passo…"
                        detalhe="Costuma levar uns 15 s."
                        etapas={ETAPAS_PASSO}
                        intervalo={4}
                        compacta
                      />
                    </motion.div>
                  ) : null}
                </AnimatePresence>
                {erroPasso && !carregandoPasso && !foraDaBiblioteca && (
                  // Sem passo: erro de verdade. Com um passo na tela, ele continua valendo: aviso neutro.
                  <div className={passo ? "aviso-neutro" : "aviso-erro"} role="alert">
                    <span>{erroPasso}</span>
                    <button type="button" className="botao botao--secundario" onClick={tentarPassoDeNovo}>
                      Tentar de novo
                    </button>
                  </div>
                )}
                {passo?.pontos_de_atencao.map((p) => (
                  <p key={p} className="perdivel" role="note">
                    <strong>Atenção</strong> <TextoDestaque texto={p} />
                  </p>
                ))}
              </div>
              <Especialista
                pergunta={capitulo || foraDaBiblioteca ? null : passo?.pergunta}
                aoEscolherCapitulo={setCapitulo}
                aoPerguntar={perguntar}
                conversa={conversa.itens}
                pendente={pendente?.pergunta ?? null}
                pendenteDesde={pendente?.desde ?? null}
                erro={falha?.mensagem ?? null}
                perguntaComErro={falha?.pergunta ?? null}
                aoTentarDeNovo={falha ? () => perguntar(falha.pergunta, falha.porVoz) : undefined}
                aoNovaConversa={() => {
                  conversa.limpar();
                  setFalha(null);
                }}
              />
            </div>
          ) : roteiro ? (
            <Roteiro jogoId={jogo.id} saber={roteiro.saber} resumo={roteiro.resumo} etapas={roteiro.etapas} fontes={roteiro.fontes} videos={roteiro.videos} />
          ) : erroRoteiro ? (
            falhaRoteiro
          ) : roteiroPedido ? (
            esperaRoteiro
          ) : (
            montarRoteiro
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

interface ErroRoteiro {
  mensagem: string;
  status: number;
}

// 409: o roteiro já está sendo montado (por este ou outro pedido); vale tentar de novo daqui a pouco.
// 429: acabaram os roteiros novos de hoje; tentar de novo não adianta, então o botão some.
function AvisoRoteiro({ erro, aoTentar }: { erro: ErroRoteiro; aoTentar: () => void }) {
  const informativo = erro.status === 409 || erro.status === 429;
  return (
    <div className={informativo ? "aviso-neutro" : "aviso-erro"} role="alert">
      <span>{erro.mensagem}</span>
      {erro.status !== 429 && (
        <button type="button" className="botao botao--secundario" onClick={aoTentar}>
          Tentar de novo
        </button>
      )}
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
