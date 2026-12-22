"use client";

import { motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { curva, duracao } from "@/lib/movimento";
import type { RespostaEspecialista } from "@/lib/tipos";
import { useVoz } from "@/lib/useVoz";

import { CartaoResposta } from "./CartaoResposta";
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

export function useConversa(jogoId: string) {
  const chave = `rp_conversa_${jogoId}`;
  const [itens, setItens] = useState<ItemConversa[]>([]);

  useEffect(() => {
    try {
      const salvo = JSON.parse(sessionStorage.getItem(chave) ?? "[]") as unknown;
      if (Array.isArray(salvo)) setItens(salvo.filter(itemValido).slice(0, GUARDAR));
    } catch {
      // Histórico ilegível: começa do zero.
    }
  }, [chave]);

  const adicionar = useCallback(
    (pergunta: string, resposta: RespostaEspecialista) => {
      setItens((atual) => {
        const nova = [{ id: Date.now(), pergunta, resposta }, ...atual].slice(0, GUARDAR);
        try {
          sessionStorage.setItem(chave, JSON.stringify(nova));
        } catch {
          // Sem armazenamento: o histórico vale só enquanto a página estiver aberta.
        }
        return nova;
      });
    },
    [chave],
  );

  return { itens, adicionar };
}

// ---------- Caixa de perguntas ----------

export function Especialista({
  pergunta,
  capitulos = ["Capítulo 5", "Capítulo 6"],
  aoEscolherCapitulo,
  aoPerguntar,
  conversa = [],
  pendente = null,
  pendenteDesde = null,
  erro = null,
  aoTentarDeNovo,
}: {
  // Pergunta do próximo passo (ex.: "Em que capítulo você está?"), respondida pelos chips.
  pergunta?: string | null;
  capitulos?: string[];
  aoEscolherCapitulo: (capitulo: string) => void;
  aoPerguntar: (texto: string, porVoz: boolean) => void;
  // Mais recente primeiro.
  conversa?: ItemConversa[];
  // Pergunta que está sendo pesquisada agora.
  pendente?: string | null;
  pendenteDesde?: number | null;
  erro?: string | null;
  aoTentarDeNovo?: () => void;
}) {
  const [capitulo, setCapitulo] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [porVoz, setPorVoz] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [atalho, setAtalho] = useState("Ctrl+Enter");
  const campo = useRef<HTMLTextAreaElement>(null);
  const voz = useVoz();
  const reduzir = useReducedMotion();
  const id = useId();
  const pesquisando = Boolean(pendente);
  const curto = texto.trim().length < MINIMO;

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

  function enviar() {
    const limpo = texto.trim();
    if (pesquisando) return;
    if (limpo.length < MINIMO) {
      setAviso("Escreva a sua dúvida com um pouco mais de detalhe.");
      campo.current?.focus();
      return;
    }
    setAviso(null);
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

  const atual = conversa[0];
  const temHistorico = Boolean(atual);

  // Respostas que já estavam no histórico quando a caixa montou (ex.: voltar para a aba Agora).
  const [jaNaTela] = useState(() => new Set(conversa.map((c) => c.id)));

  // O histórico desliza (só transform, `layout="position"`) quando algo acima dele muda de altura:
  // a espera aparece, a resposta nova chega no lugar dela, o erro aparece ou os chips de capítulo
  // somem. O resto (digitar, o campo crescer) não mexe nele.
  const chaveDoHistorico = `${atual?.id ?? 0}|${pendente ? 1 : 0}|${erro ? 1 : 0}|${pergunta ? 1 : 0}`;
  const chaveAtual = useRef(chaveDoHistorico);
  useLayoutEffect(() => {
    chaveAtual.current = chaveDoHistorico;
  });

  // Quem rolou para dentro do histórico fica parado: a ancoragem de rolagem do navegador segura o
  // que está sendo lido, e deslizar por cima disso viraria um pulo. Enquanto o topo da tela estiver
  // dentro do histórico (a raiz do observador vira uma linha no topo), a chave fica congelada no
  // valor de quando a leitura começou, e o Motion nem mede. Congelar no mesmo valor não interrompe
  // um deslize que já começou.
  const historico = useRef<HTMLDivElement>(null);
  const [chaveCongelada, setChaveCongelada] = useState<string | null>(null);
  useEffect(() => {
    const el = historico.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observador = new IntersectionObserver(([e]) => setChaveCongelada(e.isIntersecting ? chaveAtual.current : null), {
      rootMargin: "0px 0px -100% 0px",
    });
    observador.observe(el);
    return () => {
      observador.disconnect();
      setChaveCongelada(null);
    };
  }, [temHistorico]);

  const dependenciaDoHistorico = reduzir ? "parado" : (chaveCongelada ?? chaveDoHistorico);
  const transicaoHistorico = { duration: reduzir ? 0 : duracao.transicao, ease: curva.saida };

  return (
    <section className="especialista" aria-labelledby={`${id}-titulo`}>
      <header className="especialista__cabeca">
        <Emblema nivel="platina" tamanho={20} decorativo />
        <h2 id={`${id}-titulo`}>Especialista Rota</h2>
        <span className="especialista__ia">IA</span>
      </header>
      <p className="especialista__sub">Pesquisa guias de troféus e vídeos para responder com o onde, o quanto e o passo a passo.</p>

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

      <form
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
          placeholder="Ex.: Estou no capítulo 3. O que falta para terminar a missão do ferreiro sem perder o troféu?"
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

      {pendente && <EsperaPesquisa pergunta={pendente} desde={pendenteDesde} etapas={ETAPAS_PERGUNTA} />}

      {erro && !pendente && (
        <div className="aviso-erro" role="alert">
          <span>{erro}</span>
          {aoTentarDeNovo && (
            <button type="button" className="botao botao--secundario" onClick={aoTentarDeNovo}>
              Tentar de novo
            </button>
          )}
        </div>
      )}

      {atual && (
        <div className="historico" ref={historico}>
          {/* As anteriores ficam abertas também: as fontes de cada resposta nunca ficam escondidas.
              Lista única com chave estável: a resposta que era a atual não remonta ao descer. */}
          {conversa.flatMap((item, i) => {
            // Só a resposta que chegou com a caixa aberta entra ("Entrar na tela"). Ao voltar para a aba
            // Agora, quem já estava no histórico aparece pronto, sem repetir a entrada.
            const entra = i === 0 && !reduzir && !jaNaTela.has(item.id);
            const cartao = (
              <motion.div
                key={item.id}
                layout={reduzir ? false : "position"}
                layoutDependency={dependenciaDoHistorico}
                initial={entra ? { opacity: 0, y: 8 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={transicaoHistorico}
              >
                <CartaoResposta pergunta={item.pergunta} resposta={item.resposta} aoOuvir={voz.falar} anterior={i > 0} />
              </motion.div>
            );
            if (i !== 1) return [cartao];
            return [
              <motion.h3
                key="titulo-anteriores"
                className="historico__titulo"
                layout={reduzir ? false : "position"}
                layoutDependency={dependenciaDoHistorico}
                transition={transicaoHistorico}
              >
                Perguntas anteriores nesta sessão
              </motion.h3>,
              cartao,
            ];
          })}
        </div>
      )}

      {/* Aviso curto para leitor de tela; a resposta inteira não é lida sozinha. */}
      <p className="sr-only" aria-live="polite">
        {atual && !pendente ? `Resposta pronta. ${atual.pergunta}` : ""}
      </p>

      {!atual && !pendente && !erro && (
        <p className="especialista__vazio">
          Pergunte o que quiser deste jogo: onde fica um colecionável, como pegar um troféu difícil, o que falta numa missão.
        </p>
      )}
    </section>
  );
}
