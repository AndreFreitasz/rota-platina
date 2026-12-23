"use client";

import { motion, useReducedMotion } from "motion/react";
import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { curva, duracao } from "@/lib/movimento";
import type { RespostaEspecialista, TurnoConversa } from "@/lib/tipos";
import { useVoz } from "@/lib/useVoz";

import { CartaoResposta, textoDoTurno } from "./CartaoResposta";
import { Emblema } from "./Emblema";
import { ETAPAS_PERGUNTA, EsperaPesquisa } from "./EsperaPesquisa";
import { Icone } from "./Icones";

export const LIMITE_PERGUNTA = 1000;
const MINIMO = 3;
const GUARDAR = 10;

export interface ItemConversa {
  id: number;
  pergunta: string;
  resposta: RespostaEspecialista;
}

// ---------- Histórico da sessão (por jogo, some ao fechar a aba) ----------

const listaDeTextos = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
const listaDeLinks = (v: unknown) =>
  Array.isArray(v) &&
  v.every((x) => x && typeof x === "object" && typeof (x as { url?: unknown }).url === "string" && typeof (x as { titulo?: unknown }).titulo === "string");

function itemValido(x: unknown): x is ItemConversa {
  if (!x || typeof x !== "object") return false;
  const { id, pergunta, resposta } = x as Record<string, unknown>;
  if (typeof id !== "number" || typeof pergunta !== "string" || !resposta || typeof resposta !== "object") return false;
  const r = resposta as Record<string, unknown>;
  return (
    typeof r.resposta === "string" &&
    listaDeTextos(r.passos) &&
    listaDeTextos(r.perdiveis) &&
    listaDeLinks(r.fontes) &&
    listaDeLinks(r.videos) &&
    (r.onde == null || typeof r.onde === "string") &&
    (r.tempo == null || typeof r.tempo === "string")
  );
}

function lerConversa(chave: string): ItemConversa[] {
  if (typeof window === "undefined") return [];
  try {
    const salvo = JSON.parse(sessionStorage.getItem(chave) ?? "[]") as unknown;
    if (!Array.isArray(salvo)) return [];
    // Em ordem de chegada (o id é a hora da resposta). Históricos antigos vinham do mais novo para o mais antigo.
    return salvo
      .filter(itemValido)
      .sort((a, b) => a.id - b.id)
      .slice(-GUARDAR);
  } catch {
    return []; // Histórico ilegível: começa do zero.
  }
}

function gravarConversa(chave: string, itens: ItemConversa[]) {
  try {
    if (itens.length) sessionStorage.setItem(chave, JSON.stringify(itens));
    else sessionStorage.removeItem(chave);
  } catch {
    // Sem armazenamento: a conversa vale só enquanto a página estiver aberta.
  }
}

// Conversa de um jogo, da mais antiga para a mais nova (até 10 turnos).
export function useConversa(jogoId: string) {
  const chave = `rp_conversa_${jogoId}`;
  // Lida já na montagem: a conversa guardada aparece pronta, sem animar nem ser anunciada de novo.
  // O guia só monta no navegador (depois de carregar o jogo), então não há HTML do servidor para divergir.
  const [estado, setEstado] = useState(() => ({ chave, itens: lerConversa(chave) }));
  if (estado.chave !== chave) setEstado({ chave, itens: lerConversa(chave) });
  const itens = estado.chave === chave ? estado.itens : [];

  const adicionar = useCallback((pergunta: string, resposta: RespostaEspecialista) => {
    setEstado((atual) => {
      const id = Math.max(Date.now(), (atual.itens[atual.itens.length - 1]?.id ?? 0) + 1);
      const novos = [...atual.itens, { id, pergunta, resposta }].slice(-GUARDAR);
      gravarConversa(atual.chave, novos);
      return { chave: atual.chave, itens: novos };
    });
  }, []);

  const limpar = useCallback(() => {
    setEstado((atual) => {
      gravarConversa(atual.chave, []);
      return { chave: atual.chave, itens: [] };
    });
  }, []);

  return { itens, adicionar, limpar };
}

// Turnos anteriores como contexto para a IA (a API usa os 3 últimos).
export function turnosDaConversa(itens: ItemConversa[]): TurnoConversa[] {
  return itens.map((item) => ({ pergunta: item.pergunta, resposta: textoDoTurno(item.resposta) }));
}

// ---------- Bate-papo ----------

// Nome de quem responde, em cima de cada resposta (o turno já tem o rótulo para leitor de tela).
function AutorEspecialista() {
  return (
    <p className="turno__autor" aria-hidden="true">
      <Emblema nivel="platina" tamanho={16} decorativo />
      <span>Especialista</span>
    </p>
  );
}

export function Especialista({
  pergunta,
  capitulos = ["Capítulo 5", "Capítulo 6"],
  aoEscolherCapitulo,
  aoPerguntar,
  conversa = [],
  pendente = null,
  pendenteDesde = null,
  erro = null,
  perguntaComErro = null,
  aoTentarDeNovo,
  aoNovaConversa,
}: {
  // Pergunta do próximo passo (ex.: "Em que capítulo você está?"), respondida pelos chips.
  pergunta?: string | null;
  capitulos?: string[];
  aoEscolherCapitulo: (capitulo: string) => void;
  aoPerguntar: (texto: string, porVoz: boolean) => void;
  // Da mais antiga para a mais nova.
  conversa?: ItemConversa[];
  // Pergunta que está sendo pesquisada agora.
  pendente?: string | null;
  pendenteDesde?: number | null;
  erro?: string | null;
  // A pergunta que falhou: continua no balão, com o erro no lugar da resposta.
  perguntaComErro?: string | null;
  aoTentarDeNovo?: () => void;
  aoNovaConversa?: () => void;
}) {
  const [capitulo, setCapitulo] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [porVoz, setPorVoz] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [atalho, setAtalho] = useState("Ctrl+Enter");
  const [confirmando, setConfirmando] = useState(false);
  const campo = useRef<HTMLTextAreaElement>(null);
  const formulario = useRef<HTMLFormElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const botaoNova = useRef<HTMLButtonElement>(null);
  const botaoCancelar = useRef<HTMLButtonElement>(null);
  const balaoPendente = useRef<HTMLElement>(null);
  const respostas = useRef(new Map<number, HTMLElement>());
  const voz = useVoz();
  const reduzir = useReducedMotion();
  const id = useId();
  const pesquisando = Boolean(pendente);
  const curto = texto.trim().length < MINIMO;
  const temConversa = conversa.length > 0;

  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.userAgent)) setAtalho("⌘+Enter");
  }, []);

  // O campo cresce com o texto, de 4 até 8 linhas (os limites ficam no CSS); depois rola.
  useLayoutEffect(() => {
    const el = campo.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [texto]);

  // Turnos que já estavam aqui quando a caixa montou (conversa guardada, volta para a aba Agora)
  // aparecem prontos: sem entrada, sem rolagem e sem anúncio.
  const [jaNaTela] = useState(() => new Set(conversa.map((c) => c.id)));
  const ultimo = conversa[conversa.length - 1];
  const respostaNova = ultimo && !jaNaTela.has(ultimo.id) ? ultimo : null;

  // Ao mandar: a tela vai até a pergunta (suave; com movimento reduzido, direto). A espera fica logo abaixo.
  useEffect(() => {
    if (!pendente) return;
    balaoPendente.current?.scrollIntoView?.({ behavior: reduzir ? "auto" : "smooth", block: "start" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando uma pergunta sai
  }, [pendente]);

  // Quando a resposta chega, o começo dela fica à vista. Se o navegador segurou a tela mais abaixo (quem
  // estava no campo) e o início subiu para trás das abas, volta até ele. Nunca vai para o fim da resposta.
  useLayoutEffect(() => {
    if (!respostaNova) return;
    const el = respostas.current.get(respostaNova.id);
    if (!el) return;
    const margem = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    if (el.getBoundingClientRect().top < margem) el.scrollIntoView?.({ behavior: "auto", block: "start" });
  }, [respostaNova]);

  // "Fazer outra pergunta" só aparece quando o campo ficou longe, mais de meia tela abaixo (resposta longa).
  // Perto dele, o atalho só cobriria o fim da resposta.
  const [campoLonge, setCampoLonge] = useState(false);
  useEffect(() => {
    const el = formulario.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observador = new IntersectionObserver(([e]) => setCampoLonge(!e.isIntersecting && e.boundingClientRect.top > 0), {
      rootMargin: "0px 0px 50% 0px",
    });
    observador.observe(el);
    return () => observador.disconnect();
  }, []);
  const mostrarAtalho = temConversa && campoLonge && !pesquisando && !confirmando;

  useEffect(() => {
    if (confirmando) botaoCancelar.current?.focus();
  }, [confirmando]);
  useEffect(() => {
    if (!temConversa) setConfirmando(false);
  }, [temConversa]);

  function enviar() {
    const limpo = texto.trim();
    if (pesquisando) return;
    if (limpo.length < MINIMO) {
      setAviso("Escreva a sua dúvida com um pouco mais de detalhe.");
      campo.current?.focus();
      return;
    }
    setAviso(null);
    setConfirmando(false);
    aoPerguntar(limpo.slice(0, LIMITE_PERGUNTA), porVoz);
    setTexto("");
    setPorVoz(false);
  }

  function ditar() {
    voz.ouvir((falado) => {
      setTexto((t) => `${t.trim() ? `${t.trim()} ` : ""}${falado}`.slice(0, LIMITE_PERGUNTA));
      setPorVoz(true);
      setAviso(null);
      campo.current?.focus();
    });
  }

  function irParaCampo() {
    formulario.current?.scrollIntoView?.({ behavior: reduzir ? "auto" : "smooth", block: "end" });
    campo.current?.focus({ preventScroll: true });
  }

  function cancelarNova() {
    setConfirmando(false);
    requestAnimationFrame(() => botaoNova.current?.focus());
  }

  function confirmarNova() {
    setConfirmando(false);
    aoNovaConversa?.();
    // O botão some com a conversa. Com mouse e teclado o foco vai para o campo; no toque, para o título
    // (focar o campo abriria o teclado sem a pessoa pedir).
    const fino = typeof window.matchMedia === "function" && window.matchMedia("(pointer: fine)").matches;
    (fino ? campo.current : titulo.current)?.focus();
  }

  // Entrada do balão e da resposta ("Entrar na tela" da skill): só opacidade e y. Revisão de movimento: agente animacao.
  const entrada = (entra: boolean) => ({
    initial: entra && !reduzir ? { opacity: 0, y: 8 } : false,
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduzir ? 0 : duracao.transicao, ease: curva.saida },
  });

  return (
    <section className="especialista" aria-labelledby={`${id}-titulo`}>
      <header className="especialista__cabeca">
        <Emblema nivel="platina" tamanho={20} decorativo />
        <h2 id={`${id}-titulo`} ref={titulo} tabIndex={-1}>
          Especialista Rota
        </h2>
        <span className="especialista__ia">IA</span>
        {temConversa && aoNovaConversa && !confirmando && (
          <button
            ref={botaoNova}
            type="button"
            className="especialista__nova"
            disabled={pesquisando}
            title={pesquisando ? "Espere a resposta chegar" : undefined}
            onClick={() => setConfirmando(true)}
          >
            Nova conversa
          </button>
        )}
      </header>
      <p className="especialista__sub">Pesquisa guias de troféus e vídeos para responder com o onde, o quanto e o passo a passo.</p>

      {confirmando && (
        <div
          className="especialista__confirmar"
          role="group"
          aria-labelledby={`${id}-confirmar`}
          onKeyDown={(e) => {
            if (e.key === "Escape") cancelarNova();
          }}
        >
          <p id={`${id}-confirmar`}>
            <strong>Apagar esta conversa?</strong> {conversa.length === 1 ? "A pergunta e a resposta somem" : `As ${conversa.length} perguntas e respostas somem`} deste
            aparelho.
          </p>
          <div className="especialista__confirmar-acoes">
            <button type="button" className="botao botao--secundario" onClick={confirmarNova}>
              Apagar conversa
            </button>
            <button ref={botaoCancelar} type="button" className="botao especialista__cancelar" onClick={cancelarNova}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      {pergunta && (
        <div className="especialista__capitulo">
          <p>{pergunta}</p>
          <div className="chips">
            {capitulos.map((c) => (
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
        </div>
      )}

      {(temConversa || pendente || erro) && (
        <div className="conversa">
          {/* Da mais antiga para a mais nova. O balão de uma resposta que chegou já estava na tela como
              pergunta pendente: não entra de novo. Só a resposta nova entra. */}
          {conversa.map((item, i) => (
            <Fragment key={item.id}>
              <article className="turno turno--voce" aria-label="Você perguntou">
                <p className="balao">{item.pergunta}</p>
              </article>
              <motion.article
                ref={(el: HTMLElement | null) => {
                  if (el) respostas.current.set(item.id, el);
                  else respostas.current.delete(item.id);
                }}
                className="turno turno--ia"
                aria-label="Especialista respondeu"
                {...entrada(!jaNaTela.has(item.id))}
              >
                <AutorEspecialista />
                <CartaoResposta pergunta={item.pergunta} resposta={item.resposta} aoOuvir={voz.falar} anterior={i < conversa.length - 1} emConversa />
              </motion.article>
            </Fragment>
          ))}

          {pendente && (
            <>
              <motion.article ref={balaoPendente} key="pendente" className="turno turno--voce" aria-label="Você perguntou" {...entrada(true)}>
                <p className="balao">{pendente}</p>
              </motion.article>
              <div className="turno turno--ia">
                <AutorEspecialista />
                <EsperaPesquisa desde={pendenteDesde} etapas={ETAPAS_PERGUNTA} />
              </div>
            </>
          )}

          {erro && !pendente && (
            <>
              {perguntaComErro && (
                <article className="turno turno--voce" aria-label="Você perguntou">
                  <p className="balao">{perguntaComErro}</p>
                </article>
              )}
              <div className="turno turno--ia">
                <div className="aviso-erro" role="alert">
                  <span>{erro}</span>
                  {aoTentarDeNovo && (
                    <button type="button" className="botao botao--secundario" onClick={aoTentarDeNovo}>
                      Tentar de novo
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {!temConversa && !pendente && !erro && (
        <p className="especialista__vazio">
          Pergunte o que quiser deste jogo: onde fica um colecionável, como pegar um troféu difícil, o que falta numa missão.
        </p>
      )}

      {/* Conversa longa: um atalho gruda no rodapé da área do Especialista (acima da navegação) e leva ao
          campo. Ocupa 0 px no fluxo; aparece e some só na opacidade (transição em CSS). */}
      {temConversa && (
        <div className="especialista__atalho" data-visivel={mostrarAtalho || undefined} inert={!mostrarAtalho}>
          <button type="button" className="botao especialista__atalho-botao" onClick={irParaCampo}>
            Fazer outra pergunta
            <Icone nome="seta" tamanho={16} />
          </button>
        </div>
      )}

      <form
        ref={formulario}
        className="pergunta-caixa"
        onSubmit={(e) => {
          e.preventDefault();
          enviar();
        }}
      >
        <label htmlFor={`${id}-campo`} className="pergunta-caixa__rotulo">
          Sua dúvida
        </label>
        <textarea
          id={`${id}-campo`}
          ref={campo}
          className="pergunta-caixa__campo"
          value={texto}
          rows={4}
          maxLength={LIMITE_PERGUNTA}
          aria-describedby={`${id}-dica${aviso ? ` ${id}-aviso` : ""}`}
          aria-invalid={aviso ? true : undefined}
          placeholder={
            temConversa
              ? "Continue a conversa. Ex.: E depois disso, para onde eu vou?"
              : "Ex.: Estou no capítulo 3. O que falta para terminar a missão do ferreiro sem perder o troféu?"
          }
          onChange={(e) => {
            setTexto(e.target.value);
            if (aviso) setAviso(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              enviar();
            }
          }}
        />
        {aviso && (
          <p id={`${id}-aviso`} className="campo__erro" role="alert">
            {aviso}
          </p>
        )}
        <div className="pergunta-caixa__rodape">
          <span id={`${id}-dica`} className="pergunta-caixa__dica">
            <span className="pergunta-caixa__contador">
              {texto.length}/{LIMITE_PERGUNTA}
            </span>
            <span className="pergunta-caixa__atalho"> · {atalho} envia</span>
            <span className="pergunta-caixa__privacidade">A pergunta vira busca na web: não escreva dados pessoais.</span>
          </span>
          <button
            type="button"
            className="mic"
            aria-label={voz.ouvindo ? "Ouvindo. Fale a sua dúvida" : "Ditar a pergunta"}
            aria-pressed={voz.ouvindo}
            disabled={!voz.suportado}
            title={voz.suportado ? undefined : "Este navegador não tem reconhecimento de voz"}
            onClick={ditar}
          >
            <Icone nome="microfone" tamanho={20} />
          </button>
          <button type="submit" className="botao botao--perguntar" disabled={pesquisando || curto}>
            {pesquisando ? "Pesquisando…" : "Perguntar"}
            {!pesquisando && <Icone nome="enviar" tamanho={18} />}
          </button>
        </div>
      </form>

      {/* Anúncio curto e único quando a resposta chega; a resposta inteira não é lida sozinha. */}
      <p className="sr-only" aria-live="polite">
        {respostaNova && !pendente ? `Resposta pronta. ${respostaNova.pergunta}` : ""}
      </p>
    </section>
  );
}
