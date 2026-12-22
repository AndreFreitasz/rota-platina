"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Campo } from "@/components/Campo";
import { Emblema } from "@/components/Emblema";
import { buscarJogos, usandoExemplo } from "@/lib/api";
import { perfilExemplo } from "@/lib/exemplo";
import { curva, duracao, escalonamento } from "@/lib/movimento";
import { type DadosPerfil, montarPerfil } from "@/lib/perfil";
import { useSessao } from "@/lib/sessao";

function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/);
  return ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
}

export default function Perfil() {
  const reduzir = useReducedMotion();
  const { usuario } = useSessao();
  const [p, setP] = useState<DadosPerfil | null>(usandoExemplo ? { ...perfilExemplo, temHoras: true } : null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (usandoExemplo) return;
    buscarJogos().then((jogos) => setP(montarPerfil(jogos))).catch((e: Error) => setErro(e.message));
  }, []);

  if (!usuario) return null;
  const maxHoras = Math.max(1, ...(p?.horasPorJogo.map((h) => h.horas) ?? [1]));

  return (
    <div className="pagina perfil">
      <header className="perfil__topo">
        <div className="avatar" aria-hidden="true">
          <span>{iniciais(usuario.nome)}</span>
        </div>
        <div>
          <h1>{usuario.nome}</h1>
          <p className="discreto">ID PSN: {usuario.psn_online_id}</p>
          {usandoExemplo && <p>{perfilExemplo.bio}</p>}
        </div>
      </header>
      {erro && <p className="aviso" role="alert">{erro}</p>}
      {!p && !erro && <div className="cartao cartao--carregando" aria-busy="true" aria-label="Carregando seu perfil" />}
      {p && (
        <>

      <dl className="numeros">
        <div className="numeros__platina"><dt>platinas</dt><dd>{p.platinas}</dd></div>
        <div><dt>jogos</dt><dd>{p.jogos}</dd></div>
        {p.temHoras && <div><dt>horas</dt><dd>{p.horas.toLocaleString("pt-BR")}</dd></div>}
      </dl>

      {p.estante.length > 0 && (
      <section aria-labelledby="estante">
        <h2 id="estante" className="secao">Estante de platinas</h2>
        <ul className="estante">
          {p.estante.map((item, i) => (
            <motion.li
              key={item.nome}
              className={item.nova ? "estante__item estante__item--nova" : "estante__item"}
              initial={reduzir ? false : { opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: reduzir ? 0 : i * escalonamento, duration: duracao.transicao, ease: curva.saida }}
              whileHover={reduzir ? undefined : { y: -6, rotate: -1 }}
            >
              <div className="estante__capa" style={{ background: `linear-gradient(165deg, ${item.cor}, #0B0D12)` }}>
                <Emblema nivel="platina" tamanho={item.nova ? 48 : 32} brilho={item.nova} />
              </div>
              <strong>{item.nome}</strong>
              <span className={item.nova ? "destaque" : "discreto"}>{item.nova ? "Nova · " : ""}{item.data}</span>
            </motion.li>
          ))}
        </ul>
      </section>

      )}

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
        <p className="discreto">Azul: platinado. Cinza: ainda na rota.</p>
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
