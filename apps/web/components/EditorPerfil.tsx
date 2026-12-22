"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

import { buscarOpcoesPerfil } from "@/lib/api";
import { curva, duracao } from "@/lib/movimento";
import { useSessao } from "@/lib/sessao";
import { imagemPSN } from "@/lib/temas";
import type { OpcoesPerfil } from "@/lib/tipos";

const LIMITE_BIO = 160;

// Foto e fundo do perfil são escolhidos entre o avatar da PSN e as artes dos seus jogos (sem upload).
export function EditorPerfil({
  aoFechar,
  aoMudar,
}: {
  aoFechar: () => void;
  aoMudar?: (previa: { avatar: string | null; fundo: string | null } | null) => void;
}) {
  const { usuario, salvarPerfil } = useSessao();
  const reduzir = useReducedMotion();
  const [opcoes, setOpcoes] = useState<OpcoesPerfil | null>(null);
  const [erroOpcoes, setErroOpcoes] = useState<string | null>(null);
  const [avatar, setAvatar] = useState<string | null>(usuario?.avatar_url ?? null);
  const [fundo, setFundo] = useState<string | null>(usuario?.fundo_url ?? null);
  const [bio, setBio] = useState(usuario?.bio ?? "");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Prévia na capa do perfil enquanto escolhe; ao fechar, a capa volta ao que está salvo.
  useEffect(() => {
    aoMudar?.({ avatar, fundo });
  }, [avatar, fundo, aoMudar]);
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

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    try {
      await salvarPerfil({ avatar_url: avatar, fundo_url: fundo, bio: bio.trim() || null });
      aoFechar();
    } catch (falha) {
      setErro((falha as Error).message);
      setSalvando(false);
    }
  }

  return (
    <motion.form
      className="cartao editor"
      onSubmit={salvar}
      aria-labelledby="editor-titulo"
      initial={reduzir ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: duracao.transicao, ease: curva.saida }}
    >
      <h2 id="editor-titulo" className="secao">Editar perfil</h2>
      {erroOpcoes && <p className="aviso" role="alert">{erroOpcoes}</p>}
      {!opcoes && !erroOpcoes && <div className="cartao--carregando editor__carregando" aria-busy="true" aria-label="Carregando as artes dos seus jogos" />}

      {opcoes && (
        <>
          <fieldset className="editor__grupo">
            <legend>Foto</legend>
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

          <fieldset className="editor__grupo">
            <legend>Fundo</legend>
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
        </>
      )}

      <div className="campo">
        <label htmlFor="bio">Bio</label>
        <textarea
          id="bio"
          className="editor__bio"
          rows={2}
          maxLength={LIMITE_BIO}
          value={bio}
          placeholder="Ex.: Caçador de platinas. RPG e terror são comigo."
          onChange={(e) => setBio(e.target.value)}
          aria-describedby="bio-conta"
        />
        <span id="bio-conta" className="campo__dica">{bio.length} de {LIMITE_BIO}</span>
      </div>

      {erro && <p className="formulario__falha" role="alert">{erro}</p>}
      <div className="conta__acoes">
        <button type="submit" className="botao botao--claro" disabled={salvando}>{salvando ? "Salvando…" : "Salvar perfil"}</button>
        <button type="button" className="botao" onClick={aoFechar}>Cancelar</button>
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

// Setas andam entre as opções do grupo e já escolhem (padrão de radiogroup).
function aoTeclar(e: React.KeyboardEvent<HTMLDivElement>) {
  const passo = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key];
  if (!passo) return;
  e.preventDefault();
  const botoes = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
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
