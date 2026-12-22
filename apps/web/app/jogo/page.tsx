"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

import { AnelProgresso } from "@/components/AnelProgresso";
import { Capa } from "@/components/Capa";
import { falaDaResposta } from "@/components/CartaoResposta";
import { Especialista, useConversa } from "@/components/Especialista";
import { CartaoTrofeu } from "@/components/CartaoTrofeu";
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
  marcarPassoFeito,
  passoGuardado,
  perguntarAoEspecialista,
  usandoExemplo,
} from "@/lib/api";
import { curva, duracao, mola } from "@/lib/movimento";
import { estiloDoTema, imagemPSN } from "@/lib/temas";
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
  if (!jogos) return <div className="cartao cartao--carregando" aria-busy="true" aria-label="Carregando o guia" />;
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
  if (!detalhe) return <div className="cartao cartao--carregando" aria-busy="true" aria-label="Buscando o jogo na PSN" />;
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
  const [aba, setAba] = useState<Aba>("agora");
  const [meta, setMeta] = useState<MetaJogo | null>(metaInicial ?? metaDoJogo(jogo));
  const [versao, setVersao] = useState(0);
  const [capitulo, setCapitulo] = useState<string | undefined>();
  const [passo, setPasso] = useState<ProximoPasso | null>(() => passoGuardado(jogo.id));
  // Troféus do jogo, para mostrar o troféu que o próximo passo busca (nome, descrição, ícone e progresso).
  const [listaTrofeus, setListaTrofeus] = useState<Trofeu[] | null>(trofeus ?? null);
  useEffect(() => {
    if (passo?.trofeu_id == null || listaTrofeus) return;
    buscarTrofeus(jogo.id).then(setListaTrofeus).catch(() => undefined);
  }, [passo?.trofeu_id, listaTrofeus, jogo.id]);
  const trofeuDoPasso = passo?.trofeu_id != null ? listaTrofeus?.find((t) => t.id === passo.trofeu_id) : undefined;
  const [pensando, setPensando] = useState(false);
  const [erroPasso, setErroPasso] = useState<string | null>(null);
  const reduzir = useReducedMotion();
  const voz = useVoz();

  // Especialista: histórico da sessão (mais recente primeiro), a pergunta em pesquisa e o último erro.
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

  // O próximo passo fica guardado: abrir o guia de novo não chama a IA. Ela só é chamada
  // na primeira vez, ao marcar um passo como feito ou ao escolher o capítulo.
  useEffect(() => {
    if (foraDaBiblioteca) return; // sem progresso para guiar: a tela mostra a 1ª etapa do roteiro
    if (versao === 0 && !capitulo && passoGuardado(jogo.id)) return;
    let vivo = true;
    setPensando(true);
    setErroPasso(null);
    buscarProximoPasso({ jogoId: jogo.id, capitulo, indiceExemplo: versao })
      .then((p) => vivo && setPasso(p))
      .catch((e: Error) => vivo && setErroPasso(e.message))
      .finally(() => vivo && setPensando(false));
    return () => {
      vivo = false;
    };
  }, [jogo.id, capitulo, versao, foraDaBiblioteca]);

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
    setVersao((v) => v + 1);
  }

  // Pergunta livre: a API pesquisa em guias e no YouTube (20 s a 2 min). Uma por vez.
  async function perguntar(texto: string, porVoz: boolean) {
    if (perguntando.current) return;
    perguntando.current = true;
    setPendente({ pergunta: texto, desde: Date.now() });
    setFalha(null);
    try {
      const r = await perguntarAoEspecialista({ jogoId: jogo.id, pergunta: texto, capitulo });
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
  const arte = imagemPSN(meta?.fundo ?? meta?.capa, 1400);

  return (
    <div className="pagina guia" style={estiloDoTema(meta?.tema, meta?.cor_base, meta?.cor_destaque)}>
      <header className={arte ? "guia__hero guia__hero--arte" : "guia__hero"}>
        {arte && (
          <motion.img
            className="guia__arte"
            src={arte}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            decoding="async"
            initial={reduzir ? false : { opacity: 0, scale: 1.06 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: reduzir ? 0 : duracao.arte, ease: curva.saida }}
          />
        )}
        <div className="guia__topo">
          {foraDaBiblioteca ? (
            <Capa src={meta?.capa} largura={240} cor={meta?.cor_base} className="capa capa--grande" carregar="eager" />
          ) : (
            <AnelProgresso porcentagem={jogo.progresso} feitos={feitos} total={total} />
          )}
          <div>
            <span className={jogo.guia_completo ? "selo selo--platina" : "selo"}>{jogo.guia_completo ? "Guia completo" : "Guia geral da IA"}</span>
            <h1 className="tema-titulo">{jogo.nome}</h1>
            <p className="discreto">
              {foraDaBiblioteca
                ? `Fora da sua biblioteca · ${total} troféus${jogo.plataforma ? ` · ${jogo.plataforma}` : ""}`
                : usandoExemplo
                  ? "Capítulo 5 de 8 · faltam uns 9 h"
                  : `${feitos} de ${total} troféus${jogo.plataforma ? ` · ${jogo.plataforma}` : ""}${jogo.horas ? ` · ${Math.round(jogo.horas)} h jogadas` : ""}`}
            </p>
          </div>
        </div>
      </header>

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
                <AnimatePresence mode="wait" initial={false}>
                  {foraDaBiblioteca ? null : pensando ? (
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
                  ) : passo ? (
                    <motion.article
                      key={passo.titulo}
                      className="cartao passo"
                      initial={reduzir ? false : { opacity: 0, x: 24 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={reduzir ? undefined : { opacity: 0, x: -24 }}
                      transition={{ duration: reduzir ? 0 : duracao.transicao, ease: curva.saida }}
                    >
                      {trofeuDoPasso && (
                        <div className="passo__trofeu">
                          <small className="rotulo">Troféu deste passo</small>
                          <CartaoTrofeu trofeu={{ ...trofeuDoPasso, como: null }} />
                        </div>
                      )}
                      <small className="rotulo">Próximo passo</small>
                      <h2>{semMarcas(passo.titulo)}</h2>
                      <p>
                        <TextoDestaque texto={passo.detalhe} />
                      </p>
                      <motion.button
                        type="button"
                        className="botao botao--claro"
                        whileTap={reduzir ? undefined : { scale: 0.97 }}
                        transition={{ duration: duracao.micro }}
                        onClick={marcarFeito}
                      >
                        Marcar como feito
                      </motion.button>
                    </motion.article>
                  ) : null}
                </AnimatePresence>
                {erroPasso && !pensando && !foraDaBiblioteca && (
                  <div className="aviso aviso--acao" role="alert">
                    <span>{erroPasso}</span>
                    <button type="button" className="link-botao" onClick={() => setVersao((v) => v + 1)}>
                      Tentar de novo
                    </button>
                  </div>
                )}
                {!pensando &&
                  passo?.pontos_de_atencao.map((p) => (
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
                aoTentarDeNovo={falha ? () => perguntar(falha.pergunta, falha.porVoz) : undefined}
              />
            </div>
          ) : roteiro ? (
            <Roteiro resumo={roteiro.resumo} etapas={roteiro.etapas} fontes={roteiro.fontes} videos={roteiro.videos} />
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
