"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Campo } from "@/components/Campo";
import { CartaoPlatina } from "@/components/CartaoPlatina";
import { Conquistas } from "@/components/Conquistas";
import { EditorPerfil, type PreviaPerfil } from "@/components/EditorPerfil";
import { Emblema } from "@/components/Emblema";
import { Icone } from "@/components/Icones";
import { AvatarComMoldura } from "@/components/Moldura";
import { Nivel } from "@/components/Nivel";
import { NivelPSN } from "@/components/NivelPSN";
import { RankingHoras } from "@/components/RankingHoras";
import { Vitrine } from "@/components/Vitrine";
import { buscarJogos, buscarPlatinas, buscarResumo, usandoExemplo } from "@/lib/api";
import { platinasNovas } from "@/lib/celebradas";
import { perfilExemplo } from "@/lib/exemplo";
import { curva, duracao, escalonamento } from "@/lib/movimento";
import {
  type IdMoldura,
  MOLDURAS,
  PEDRA_DA_FAIXA,
  juntarHoras,
  marcosDaEstante,
  molduraDoPerfil,
  montarMedalhas,
  montarPerfil,
} from "@/lib/perfil";
import { useSessao } from "@/lib/sessao";
import { imagemPSN } from "@/lib/temas";
import type { Jogo, Platina, Resumo } from "@/lib/tipos";

const numero = (n: number) => Math.round(n).toLocaleString("pt-BR");

export default function Perfil() {
  const reduzir = useReducedMotion();
  const { usuario } = useSessao();
  const [jogos, setJogos] = useState<Jogo[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [platinas, setPlatinas] = useState<Platina[] | null>(null);
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [erroResumo, setErroResumo] = useState(false);
  const [editando, setEditando] = useState<false | "tudo" | "vitrine">(false);
  const [previa, setPrevia] = useState<PreviaPerfil | null>(null);
  const [arteNaTela, setArteNaTela] = useState<string | null>(null);

  const carregarJogos = useCallback(() => {
    setErro(null);
    buscarJogos()
      .then(setJogos)
      .catch((e: Error) => setErro(e.message));
  }, []);
  const carregarResumo = useCallback(() => {
    setErroResumo(false);
    buscarResumo()
      .then(setResumo)
      .catch(() => setErroResumo(true));
  }, []);

  useEffect(() => {
    carregarJogos();
    carregarResumo();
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
  }, [carregarJogos, carregarResumo]);

  const p = useMemo(() => (jogos ? montarPerfil(jogos) : null), [jogos]);
  const novas = useMemo(() => new Set(platinas ? platinasNovas(platinas.map((x) => x.jogo_id)) : []), [platinas]);
  const marcos = useMemo(() => marcosDaEstante(platinas ?? []), [platinas]);
  const fundo = imagemPSN(previa ? previa.fundo : usuario?.fundo_url, 1600);

  if (!usuario) return null;
  const foto = previa ? previa.avatar : usuario.avatar_url;
  const moldura = previa?.moldura ?? molduraDoPerfil(usuario.moldura, resumo?.molduras);
  const vitrine = previa?.vitrine ?? usuario.vitrine;
  const bio = usuario.bio ?? (usandoExemplo ? perfilExemplo.bio : null);
  const estante = [...(platinas ?? [])].sort((a, b) => (b.data ?? "").localeCompare(a.data ?? ""));

  // Números da conta: o resumo da API manda; sem ele, o que dá para contar pelos jogos.
  const totalPlatinas = resumo?.platinas ?? p?.platinas ?? 0;
  const totalTrofeus = resumo?.trofeus ?? p?.trofeus ?? 0;
  const horas = resumo?.horas ?? (p?.temHoras ? p.horas : null);
  const medalhas = p || resumo ? montarMedalhas({ platinas: totalPlatinas, trofeus: totalTrofeus, horas }) : null;
  const linhasHoras = (resumo && jogos ? juntarHoras(resumo.horas_por_jogo, jogos) : null) ?? p?.horasPorJogo ?? [];
  const media = resumo?.media_conclusao ?? p?.mediaConclusao ?? 0;
  const completos = resumo?.jogos_completos ?? p?.jogosCompletos ?? 0;
  const pedra = resumo ? (PEDRA_DA_FAIXA[resumo.faixa] ?? "bronze") : null;
  const carregandoNumeros = !p && !resumo && !erro;
  // A primeira moldura ainda bloqueada: mostra o que falta para a foto subir de pedra.
  const proxima = resumo?.molduras?.find((m) => !m.desbloqueada && (MOLDURAS as readonly string[]).includes(m.id));

  return (
    <div className="pagina perfil">
      <header className="perfil-topo" data-arte={fundo ? "sim" : "nao"}>
        <div className="perfil-topo__palco" aria-hidden="true">
          {fundo && (
            <motion.img
              key={fundo}
              className="perfil-topo__arte"
              src={fundo}
              alt=""
              referrerPolicy="no-referrer"
              decoding="async"
              onLoad={() => setArteNaTela(fundo)}
              initial={reduzir ? false : { opacity: 0, scale: 1.05 }}
              animate={reduzir || arteNaTela === fundo ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 1.05 }}
              transition={{ duration: reduzir ? 0 : duracao.arte, ease: curva.saida }}
            />
          )}
          <div className="perfil-topo__veu" />
        </div>

        <div className="perfil-topo__corpo">
          <AvatarComMoldura moldura={moldura} foto={foto} nome={usuario.nome} className="perfil-topo__avatar" />
          <div className="perfil-topo__identidade">
            <h1>{usuario.nome}</h1>
            <p className="perfil-topo__linha">
              {usuario.psn_online_id && (
                <span className="perfil-topo__psn">
                  <Icone nome="controle" tamanho={16} />
                  {usuario.psn_online_id}
                </span>
              )}
              {resumo && pedra && (
                <span className="perfil-topo__nivel" data-nivel={pedra}>
                  <Emblema nivel={pedra} tamanho={16} decorativo />
                  Nível {resumo.nivel} · {resumo.faixa}
                </span>
              )}
            </p>
            {bio && <p className="perfil-topo__bio">{bio}</p>}
          </div>
          {!editando && (
            <button type="button" className="botao botao--claro perfil-topo__editar" onClick={() => setEditando("tudo")}>
              <Icone nome="lapis" tamanho={16} />
              Editar perfil
            </button>
          )}
        </div>

        <dl className="perfil-numeros" aria-busy={carregandoNumeros || undefined}>
          <div className="perfil-numeros__platina">
            <dt>
              <Emblema nivel="platina" tamanho={18} decorativo />
              Platinas
            </dt>
            <dd>{carregandoNumeros ? "–" : numero(totalPlatinas)}</dd>
          </div>
          <div>
            <dt>
              <Icone nome="trofeu" tamanho={18} />
              Troféus
            </dt>
            <dd>{carregandoNumeros ? "–" : numero(totalTrofeus)}</dd>
          </div>
          <div>
            <dt>
              <Icone nome="controle" tamanho={18} />
              Jogos
            </dt>
            <dd>{carregandoNumeros ? "–" : numero(resumo?.jogos ?? p?.jogos ?? 0)}</dd>
          </div>
        </dl>
      </header>

      {editando && (
        <EditorPerfil
          aoFechar={() => setEditando(false)}
          aoMudar={setPrevia}
          molduras={resumo?.molduras ?? (erroResumo ? [] : null)}
          platinas={platinas}
          secaoInicial={editando === "vitrine" ? "vitrine" : undefined}
        />
      )}

      {erro && (
        <div className="aviso-erro" role="alert">
          <span>{erro}</span>
          <button type="button" className="botao botao--secundario" onClick={carregarJogos}>
            Tentar de novo
          </button>
        </div>
      )}

      <Vitrine platinas={platinas} ids={vitrine} aoEscolher={() => setEditando("vitrine")} />

      <section className="perfil-dados" aria-labelledby="numeros-titulo">
        <h2 id="numeros-titulo" className="secao">
          Seus números
        </h2>
        <div className="perfil-dados__grade">
          {resumo?.psn ? (
            <NivelPSN psn={resumo.psn} demonstracao={usandoExemplo} />
          ) : erroResumo ? (
            <div className="aviso-neutro" role="alert">
              <span>Não deu para carregar o nível agora.</span>
              <button type="button" className="botao botao--secundario" onClick={carregarResumo}>
                Tentar de novo
              </button>
            </div>
          ) : !resumo ? (
            <div className="cartao cartao--carregando psn--carregando" aria-busy="true" aria-label="Carregando o nível da PSN" />
          ) : null}
          <div className="perfil-dados__lado">
            {resumo && <Nivel resumo={resumo} />}
            {proxima && (
              <section className="cartao proxima-moldura" aria-labelledby="proxima-moldura">
                <AvatarComMoldura moldura={proxima.id as IdMoldura} foto={foto} nome={usuario.nome} />
                <div className="proxima-moldura__texto">
                  <span className="rotulo" id="proxima-moldura">
                    Próxima moldura
                  </span>
                  <strong>{proxima.nome}</strong>
                  <span className="proxima-moldura__requisito">
                    <Icone nome="cadeado" tamanho={14} />
                    Libera com {proxima.requisito.charAt(0).toLowerCase() + proxima.requisito.slice(1)}
                  </span>
                </div>
              </section>
            )}
          </div>
        </div>
        {(p || resumo) && (
          <dl className="chave">
            <div>
              <dt>
                <Icone nome="medidor" tamanho={18} />
                Média de conclusão
              </dt>
              <dd>{media}%</dd>
              <span className="barra" aria-hidden="true">
                <span className="barra__preenchida" style={{ transform: `scaleX(${Math.min(1, media / 100)})` }} />
              </span>
            </div>
            <div>
              <dt>
                <Icone nome="check" tamanho={18} />
                Jogos 100%
              </dt>
              <dd>{numero(completos)}</dd>
            </div>
            <div>
              <dt>
                <Icone nome="relogio" tamanho={18} />
                Horas jogadas
              </dt>
              <dd>{horas ? `${numero(horas)} h` : "–"}</dd>
              {!horas && <span className="chave__nota">A PSN só conta horas no PS5.</span>}
            </div>
          </dl>
        )}
      </section>

      <section aria-labelledby="conquistas">
        <h2 id="conquistas" className="secao">
          Conquistas
        </h2>
        {medalhas ? <Conquistas medalhas={medalhas} /> : !erro && <div className="cartao cartao--carregando" aria-busy="true" aria-label="Carregando suas conquistas" />}
      </section>

      <section aria-labelledby="estante">
        <h2 id="estante" className="secao">
          Estante de platinas
        </h2>
        {!platinas && <div className="cartao cartao--carregando" aria-busy="true" aria-label="Carregando sua estante" />}
        {platinas && estante.length === 0 && (
          <div className="cartao vazio estante-vazia">
            <Emblema nivel="platina" tamanho={40} decorativo />
            <h3>Sua primeira platina vai morar aqui</h3>
            <p className="discreto">Cada platina vira um troféu com a capa e as cores do jogo.</p>
            <Link href="/jogo/" className="botao">
              Abrir o guia
            </Link>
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
                <CartaoPlatina platina={item} nova={novas.has(item.jogo_id)} marco={marcos.get(item.jogo_id)} />
              </motion.li>
            ))}
          </ul>
        )}
      </section>

      {linhasHoras.length > 0 && (
        <section aria-labelledby="horas">
          <div className="secao__linha">
            <h2 id="horas" className="secao">
              Horas por jogo
            </h2>
            <span className="discreto">Top {linhasHoras.length} · PSN</span>
          </div>
          <RankingHoras linhas={linhasHoras} />
          <p className="discreto">Horas registradas pela PSN. Só jogos de PS5 informam o tempo.</p>
        </section>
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
