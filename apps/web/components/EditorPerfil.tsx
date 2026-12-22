"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { buscarOpcoesPerfil, buscarPlatinas, buscarResumo } from "@/lib/api";
import { curva, duracao } from "@/lib/movimento";
import { type IdMoldura, LIMITE_VITRINE, MOLDURAS, alternarVitrine, molduraDoPerfil } from "@/lib/perfil";
import { useSessao } from "@/lib/sessao";
import { imagemPSN } from "@/lib/temas";
import type { Moldura, OpcoesPerfil, Platina } from "@/lib/tipos";

import { Icone } from "./Icones";
import { AvatarComMoldura } from "./Moldura";
import { TrofeuDoJogo } from "./TrofeuDoJogo";

const LIMITE_BIO = 160;

export interface PreviaPerfil {
  avatar: string | null;
  fundo: string | null;
  moldura: IdMoldura;
  vitrine: string[];
}

const ehMoldura = (id: unknown): id is IdMoldura => typeof id === "string" && (MOLDURAS as readonly string[]).includes(id);

// Foto e fundo vêm do avatar da PSN e das artes dos seus jogos (sem upload). A moldura e a vitrine
// deixam o perfil com a cara de quem joga: molduras bloqueadas aparecem com o que falta para liberar.
export function EditorPerfil({
  aoFechar,
  aoMudar,
  molduras,
  platinas,
  secaoInicial,
}: {
  aoFechar: () => void;
  aoMudar?: (previa: PreviaPerfil | null) => void;
  molduras?: Moldura[] | null;
  platinas?: Platina[] | null;
  secaoInicial?: "vitrine";
}) {
  const { usuario, salvarPerfil } = useSessao();
  const reduzir = useReducedMotion();
  const [opcoes, setOpcoes] = useState<OpcoesPerfil | null>(null);
  const [erroOpcoes, setErroOpcoes] = useState<string | null>(null);
  const [avatar, setAvatar] = useState<string | null>(usuario?.avatar_url ?? null);
  const [fundo, setFundo] = useState<string | null>(usuario?.fundo_url ?? null);
  const [bio, setBio] = useState(usuario?.bio ?? "");
  const [escolhida, setEscolhida] = useState<IdMoldura | null>(ehMoldura(usuario?.moldura) ? usuario.moldura : null);
  const [vitrine, setVitrine] = useState<string[]>(usuario?.vitrine ?? []);
  const [listaMolduras, setListaMolduras] = useState<Moldura[] | null>(molduras ?? null);
  const [listaPlatinas, setListaPlatinas] = useState<Platina[] | null>(platinas ?? null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const grupoVitrine = useRef<HTMLFieldSetElement>(null);

  // Sem escolha salva, vale a melhor moldura já liberada (a mesma que o perfil mostra).
  const moldura = escolhida ?? molduraDoPerfil(null, listaMolduras ?? undefined);

  // Prévia no topo do perfil enquanto escolhe; ao fechar, o topo volta ao que está salvo.
  useEffect(() => {
    aoMudar?.({ avatar, fundo, moldura, vitrine });
  }, [avatar, fundo, moldura, vitrine, aoMudar]);
  useEffect(() => () => aoMudar?.(null), [aoMudar]);

  useEffect(() => {
    let vivo = true;
    let tentativa: ReturnType<typeof setTimeout> | undefined;
    const carregar = (vez: number) =>
      buscarOpcoesPerfil()
        .then((o) => {
          if (!vivo) return;
          setOpcoes(o);
          // As artes dos jogos chegam aos poucos na primeira vez: tenta de novo algumas vezes.
          if (!o.completo && vez < 3) tentativa = setTimeout(() => carregar(vez + 1), 8000);
        })
        .catch((e: Error) => vivo && setErroOpcoes(e.message));
    void carregar(0);
    return () => {
      vivo = false;
      clearTimeout(tentativa);
    };
  }, []);

  // Molduras e platinas: da página, quando ela já tem; senão o editor busca.
  useEffect(() => {
    if (molduras) return setListaMolduras(molduras);
    if (molduras === null) return;
    let vivo = true;
    buscarResumo()
      .then((r) => vivo && setListaMolduras(r.molduras ?? []))
      .catch(() => vivo && setListaMolduras([]));
    return () => {
      vivo = false;
    };
  }, [molduras]);
  useEffect(() => {
    if (platinas) return setListaPlatinas(platinas);
    if (platinas === null) return;
    let vivo = true;
    buscarPlatinas()
      .then((r) => vivo && setListaPlatinas(r.platinas))
      .catch(() => vivo && setListaPlatinas([]));
    return () => {
      vivo = false;
    };
  }, [platinas]);

  // "Escolher as 3" no perfil abre o editor já na vitrine.
  useEffect(() => {
    if (secaoInicial !== "vitrine") return;
    const quadro = requestAnimationFrame(() => {
      grupoVitrine.current?.scrollIntoView?.({ block: "start", behavior: reduzir ? "auto" : "smooth" });
      grupoVitrine.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(quadro);
  }, [secaoInicial, reduzir]);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    try {
      const ids = new Set((listaPlatinas ?? []).map((p) => p.jogo_id));
      await salvarPerfil({
        avatar_url: avatar,
        fundo_url: fundo,
        bio: bio.trim() || null,
        ...(escolhida ? { moldura: escolhida } : {}),
        // Só platinas que ainda existem na conta (a API recusa o resto).
        vitrine: listaPlatinas ? vitrine.filter((id) => ids.has(id)) : vitrine,
      });
      aoFechar();
    } catch (falha) {
      setErro((falha as Error).message);
      setSalvando(false);
    }
  }

  const cheia = vitrine.length >= LIMITE_VITRINE;

  return (
    <motion.form
      className="cartao editor"
      onSubmit={salvar}
      aria-labelledby="editor-titulo"
      initial={reduzir ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: duracao.transicao, ease: curva.saida }}
    >
      <div className="editor__cabeca">
        <h2 id="editor-titulo" className="secao">
          Editar perfil
        </h2>
        <p className="discreto">O topo da página mostra como vai ficar.</p>
      </div>
      {erroOpcoes && (
        <p className="aviso-erro" role="alert">
          {erroOpcoes}
        </p>
      )}
      {!opcoes && !erroOpcoes && <div className="cartao--carregando editor__carregando" aria-busy="true" aria-label="Carregando as artes dos seus jogos" />}

      {opcoes && (
        <fieldset className="editor__grupo">
          <legend>
            <Icone nome="pessoas" tamanho={16} /> Foto
          </legend>
          <div className="editor__fotos" role="radiogroup" aria-label="Foto do perfil" onKeyDown={aoTeclar}>
            <Opcao escolhida={avatar === null} aoEscolher={() => setAvatar(null)} rotulo="Suas iniciais" redonda>
              <span className="editor__iniciais">Aa</span>
            </Opcao>
            {opcoes.avatares.map((o) => (
              <Opcao key={o.url} escolhida={avatar === o.url} aoEscolher={() => setAvatar(o.url)} rotulo={o.rotulo} redonda>
                <Imagem url={o.url} largura={160} />
              </Opcao>
            ))}
          </div>
        </fieldset>
      )}

      {listaMolduras === null ? (
        <div className="cartao--carregando editor__carregando" aria-busy="true" aria-label="Carregando as molduras" />
      ) : (
        listaMolduras.length > 0 && (
          <fieldset className="editor__grupo">
            <legend>
              <Icone nome="estrela" tamanho={16} /> Moldura
            </legend>
            <p className="editor__ajuda">Cada moldura é uma pedra da rota. As bloqueadas mostram o que falta.</p>
            <div className="editor__molduras" role="radiogroup" aria-label="Moldura da foto" onKeyDown={aoTeclar}>
              {listaMolduras.filter((m) => ehMoldura(m.id)).map((m) => {
                const marcada = moldura === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={marcada}
                    aria-disabled={!m.desbloqueada || undefined}
                    tabIndex={marcada ? 0 : -1}
                    aria-label={m.desbloqueada ? m.nome : `${m.nome}, bloqueada. Libera com ${m.requisito}`}
                    className={m.desbloqueada ? "moldura-opcao" : "moldura-opcao moldura-opcao--bloqueada"}
                    onClick={() => m.desbloqueada && setEscolhida(m.id as IdMoldura)}
                  >
                    <span className="moldura-opcao__arte">
                      {/* A opção escolhida assenta (e brilha, nas mais altas) ao ser tocada; as outras ficam paradas. */}
                      <AvatarComMoldura moldura={m.id as IdMoldura} foto={avatar} nome={usuario?.nome ?? ""} tamanho={76} escolhida={marcada} />
                      {!m.desbloqueada && (
                        <span className="moldura-opcao__cadeado">
                          <Icone nome="cadeado" tamanho={14} />
                        </span>
                      )}
                    </span>
                    <span className="moldura-opcao__nome">{m.nome}</span>
                    <span className="moldura-opcao__estado">{m.desbloqueada ? (marcada ? "Em uso" : "Liberada") : m.requisito}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        )
      )}

      {opcoes && (
        <fieldset className="editor__grupo">
          <legend>
            <Icone nome="imagem" tamanho={16} /> Fundo
          </legend>
          <div className="editor__fundos" role="radiogroup" aria-label="Fundo do perfil" onKeyDown={aoTeclar}>
            <Opcao escolhida={fundo === null} aoEscolher={() => setFundo(null)} rotulo="Fundo padrão">
              <span className="editor__padrao" />
            </Opcao>
            {opcoes.fundos.map((o) => (
              <Opcao key={o.url} escolhida={fundo === o.url} aoEscolher={() => setFundo(o.url)} rotulo={o.rotulo}>
                <Imagem url={o.url} largura={420} />
              </Opcao>
            ))}
          </div>
          <button type="button" className="link-botao editor__remover" disabled={fundo === null} onClick={() => setFundo(null)}>
            Remover fundo
          </button>
          {!opcoes.completo && <p className="discreto">Buscando mais artes dos seus jogos…</p>}
          {opcoes.completo && opcoes.fundos.length === 0 && <p className="discreto">As artes aparecem aqui depois que a PSN devolver seus jogos.</p>}
        </fieldset>
      )}

      <fieldset className="editor__grupo" id="editor-vitrine" ref={grupoVitrine} tabIndex={-1}>
        <legend>
          <Icone nome="trofeu" tamanho={16} /> Vitrine
          <span className="editor__conta">
            {vitrine.length} de {LIMITE_VITRINE}
          </span>
        </legend>
        <p className="editor__ajuda">Toque em até 3 platinas para o topo do perfil, na ordem que quiser.</p>
        {listaPlatinas === null && <div className="cartao--carregando editor__carregando" aria-busy="true" aria-label="Carregando suas platinas" />}
        {listaPlatinas?.length === 0 && <p className="discreto">Sua primeira platina aparece aqui para você destacar.</p>}
        {listaPlatinas && listaPlatinas.length > 0 && (
          <ul className="editor__vitrine">
            {listaPlatinas.map((p) => {
              const posicao = vitrine.indexOf(p.jogo_id);
              const fora = cheia && posicao < 0;
              return (
                <li key={p.jogo_id}>
                  <button
                    type="button"
                    className="vitrine-opcao"
                    aria-pressed={posicao >= 0}
                    aria-disabled={fora || undefined}
                    aria-label={posicao >= 0 ? `${p.nome}, ${posicao + 1}ª na vitrine` : p.nome}
                    onClick={() => !fora && setVitrine((v) => alternarVitrine(v, p.jogo_id))}
                  >
                    <TrofeuDoJogo nome={p.nome} meta={p.meta} tamanho={52} />
                    <span className="vitrine-opcao__nome">{p.nome}</span>
                    <span className="vitrine-opcao__marca" aria-hidden="true">
                      {posicao >= 0 ? posicao + 1 : ""}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {cheia && (
          <p className="editor__ajuda" role="status">
            Vitrine cheia. Tire uma para trocar.
          </p>
        )}
      </fieldset>

      <div className="campo">
        <label htmlFor="bio">Bio</label>
        <textarea
          id="bio"
          className="editor__bio"
          rows={3}
          maxLength={LIMITE_BIO}
          value={bio}
          placeholder="Ex.: Caçador de platinas. RPG e terror são comigo."
          onChange={(e) => setBio(e.target.value)}
          aria-describedby="bio-conta"
        />
        <span id="bio-conta" className="campo__dica">
          {bio.length} de {LIMITE_BIO}
        </span>
      </div>

      {erro && (
        <p className="formulario__falha" role="alert">
          {erro}
        </p>
      )}
      <div className="editor__acoes">
        <button type="submit" className="botao botao--claro" disabled={salvando}>
          {salvando ? "Salvando…" : "Salvar perfil"}
        </button>
        <button type="button" className="botao" onClick={aoFechar}>
          Cancelar
        </button>
      </div>
    </motion.form>
  );
}

function Opcao({
  escolhida,
  aoEscolher,
  rotulo,
  redonda = false,
  children,
}: {
  escolhida: boolean;
  aoEscolher: () => void;
  rotulo: string;
  redonda?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={escolhida}
      tabIndex={escolhida ? 0 : -1}
      aria-label={rotulo}
      title={rotulo}
      className={redonda ? "opcao opcao--redonda" : "opcao"}
      onClick={aoEscolher}
    >
      {children}
    </button>
  );
}

// Setas andam entre as opções do grupo e já escolhem (padrão de radiogroup). Bloqueadas ficam de fora.
function aoTeclar(e: React.KeyboardEvent<HTMLDivElement>) {
  const passo = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key];
  if (!passo) return;
  e.preventDefault();
  const botoes = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]:not([aria-disabled="true"])')];
  if (!botoes.length) return;
  const atual = botoes.indexOf(document.activeElement as HTMLButtonElement);
  const proximo = botoes[(atual + passo + botoes.length) % botoes.length];
  proximo?.focus();
  proximo?.click();
}

function Imagem({ url, largura }: { url: string; largura: number }) {
  const src = imagemPSN(url, largura);
  // eslint-disable-next-line @next/next/no-img-element -- export estático
  return src ? <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" /> : null;
}
