"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { Campo } from "@/components/Campo";
import { CartaoPlatina } from "@/components/CartaoPlatina";
import { EditorPerfil } from "@/components/EditorPerfil";
import { Nivel } from "@/components/Nivel";
import { buscarJogos, buscarPlatinas, buscarResumo, usandoExemplo } from "@/lib/api";
import { perfilExemplo } from "@/lib/exemplo";
import { curva, duracao, escalonamento } from "@/lib/movimento";
import { type DadosPerfil, montarPerfil } from "@/lib/perfil";
import { useSessao } from "@/lib/sessao";
import { platinasNovas } from "@/lib/celebradas";
import { imagemPSN } from "@/lib/temas";
import type { Platina, Resumo } from "@/lib/tipos";

function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/);
  return ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
}

export default function Perfil() {
  const reduzir = useReducedMotion();
  const { usuario } = useSessao();
  const [p, setP] = useState<DadosPerfil | null>(usandoExemplo ? { ...perfilExemplo, temHoras: true } : null);
  const [platinas, setPlatinas] = useState<Platina[] | null>(null);
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [editando, setEditando] = useState(false);
  const [previa, setPrevia] = useState<{ avatar: string | null; fundo: string | null } | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!usandoExemplo) buscarJogos().then((jogos) => setP(montarPerfil(jogos))).catch((e: Error) => setErro(e.message));
    buscarResumo().then(setResumo).catch(() => undefined);
    // A estante chega aos poucos na primeira vez (a PSN devolve as artes jogo a jogo): pede de novo até completar.
    let vivo = true;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const carregar = (vez: number) =>
      buscarPlatinas()
        .then((r) => {
          if (!vivo) return;
          setPlatinas(r.platinas);
          if (!r.completo && vez < 4) espera = setTimeout(() => carregar(vez + 1), 6000);
        })
        .catch(() => vivo && setPlatinas([]));
    void carregar(0);
    return () => {
      vivo = false;
      clearTimeout(espera);
    };
  }, []);

  const novas = useMemo(() => new Set(platinas ? platinasNovas(platinas.map((p) => p.jogo_id)) : []), [platinas]);

  if (!usuario) return null;
  const maxHoras = Math.max(1, ...(p?.horasPorJogo.map((h) => h.horas) ?? [1]));
  const estante = [...(platinas ?? [])].sort((a, b) => (b.data ?? "").localeCompare(a.data ?? ""));
  const fundo = imagemPSN(previa ? previa.fundo : usuario.fundo_url, 1600);
  const foto = imagemPSN(previa ? previa.avatar : usuario.avatar_url, 240);
  const bio = usuario.bio ?? (usandoExemplo ? perfilExemplo.bio : null);

  return (
    <div className="pagina perfil">
      <header className={fundo ? "perfil__capa perfil__capa--arte" : "perfil__capa"}>
        {fundo && (
          <motion.img
            key={fundo}
            className="perfil__arte"
            src={fundo}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            decoding="async"
            initial={reduzir ? false : { opacity: 0, scale: 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: reduzir ? 0 : duracao.arte, ease: curva.saida }}
          />
        )}
        <div className="perfil__topo">
          <div className={foto ? "avatar avatar--foto" : "avatar"} aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element -- export estático */}
            <span>{foto ? <img src={foto} alt="" referrerPolicy="no-referrer" /> : iniciais(usuario.nome)}</span>
          </div>
          <div className="perfil__nome">
            <h1>{usuario.nome}</h1>
            <p className="discreto">ID PSN: {usuario.psn_online_id}{resumo ? ` · Nível ${resumo.nivel}` : ""}</p>
            {bio && <p className="perfil__bio">{bio}</p>}
          </div>
          {!editando && (
            <button type="button" className="botao perfil__editar" onClick={() => setEditando(true)}>
              Editar perfil
            </button>
          )}
        </div>
      </header>

      {editando && <EditorPerfil aoFechar={() => setEditando(false)} aoMudar={setPrevia} />}
      {erro && <p className="aviso" role="alert">{erro}</p>}
      {!p && !erro && <div className="cartao cartao--carregando" aria-busy="true" aria-label="Carregando seu perfil" />}
      {p && (
        <>
          <dl className="numeros">
            <div className="numeros__platina"><dt>platinas</dt><dd>{p.platinas}</dd></div>
            <div><dt>jogos</dt><dd>{p.jogos}</dd></div>
            {p.temHoras && <div><dt>horas</dt><dd>{p.horas.toLocaleString("pt-BR")}</dd></div>}
          </dl>

          {resumo && <Nivel resumo={resumo} />}

          <section aria-labelledby="estante">
            <h2 id="estante" className="secao">Estante de platinas</h2>
            {!platinas && <div className="cartao cartao--carregando" aria-busy="true" aria-label="Carregando sua estante" />}
            {platinas && estante.length === 0 && (
              <div className="cartao vazio">
                <h2>Sua primeira platina vai morar aqui</h2>
                <p className="discreto">Cada platina ganha um card com a arte, as cores e a fonte do jogo.</p>
              </div>
            )}
            {estante.length > 0 && (
              <ul className="estante">
                {estante.map((item, i) => (
                  <motion.li
                    key={item.jogo_id}
                    initial={reduzir ? false : { opacity: 0, y: 12, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ delay: reduzir ? 0 : Math.min(i, 7) * escalonamento, duration: duracao.transicao, ease: curva.saida }}
                  >
                    <CartaoPlatina platina={item} nova={novas.has(item.jogo_id)} />
                  </motion.li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="conquistas">
            <h2 id="conquistas" className="secao">Conquistas</h2>
            <ul className="conquistas">
              {p.conquistas.map((c) => (
                <li key={c.titulo} className={c.feito ? "conquista conquista--feita" : "conquista"}>
                  <strong>{c.titulo}</strong>
                  <span>{c.detalhe}</span>
                  {c.progresso !== undefined && (
                    <span className="barra" aria-hidden="true">
                      <span className="barra__preenchida" style={{ transform: `scaleX(${c.progresso})` }} />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>

          {p.temHoras && (
            <section aria-labelledby="horas">
              <h2 id="horas" className="secao">Horas por jogo</h2>
              <ul className="horas">
                {p.horasPorJogo.map((h) => (
                  <li key={h.nome}>
                    <span>{h.nome}</span>
                    <span className="barra" aria-hidden="true">
                      <span className={h.platinado ? "barra__preenchida" : "barra__preenchida barra__preenchida--cinza"} style={{ transform: `scaleX(${h.horas / maxHoras})` }} />
                    </span>
                    <span className="discreto">{h.horas} h</span>
                  </li>
                ))}
              </ul>
              <p className="discreto">Azul: platinado. Cinza: ainda na rota. Horas registradas pela PSN.</p>
            </section>
          )}
        </>
      )}

      <Conta />
    </div>
  );
}

function Conta() {
  const { usuario, sair, excluirConta } = useSessao();
  const [excluindo, setExcluindo] = useState(false);
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function confirmarExclusao(e: React.FormEvent) {
    e.preventDefault();
    if (!senha) return setErro("Digite sua senha para confirmar.");
    setOcupado(true);
    setErro(null);
    try {
      await excluirConta(senha);
    } catch (falha) {
      setErro((falha as Error).message);
      setOcupado(false);
    }
  }

  return (
    <section aria-labelledby="conta" className="conta">
      <h2 id="conta" className="secao">Conta</h2>
      <dl className="conta__dados">
        <div><dt>E-mail</dt><dd>{usuario?.email}</dd></div>
        <div>
          <dt>ID da PSN</dt>
          <dd>{usuario?.psn_online_id} <Link href="/conectar-psn/" className="link">Trocar</Link></dd>
        </div>
        <div><dt>Plano</dt><dd>{usuario?.plano === "pro" ? "Pro" : "Grátis"}</dd></div>
      </dl>
      <div className="conta__acoes">
        <button type="button" className="botao" onClick={() => void sair()}>Sair</button>
        {!excluindo && (
          <button type="button" className="botao botao--perigo" onClick={() => setExcluindo(true)}>Excluir conta</button>
        )}
      </div>
      {excluindo && (
        <form className="formulario conta__excluir" onSubmit={confirmarExclusao} noValidate>
          <p>Isso apaga sua conta e seus dados do Rota Platina. Seus troféus na PSN não mudam.</p>
          <Campo rotulo="Sua senha" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} erro={erro} />
          <div className="conta__acoes">
            <button type="submit" className="botao botao--perigo" disabled={ocupado}>{ocupado ? "Excluindo…" : "Excluir para sempre"}</button>
            <button type="button" className="botao" onClick={() => { setExcluindo(false); setSenha(""); setErro(null); }}>Cancelar</button>
          </div>
        </form>
      )}
    </section>
  );
}
