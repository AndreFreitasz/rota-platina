import { fontesExemplo, jogosExemplo, passosExemplo, respostaExemplo, resumoExemplo, roteiroExemplo, videosExemplo } from "./exemplo";
import type { Categoria, GuiaTrofeu, SecaoGuia,
  EtapaRoteiro,
  Fonte,
  Jogo,
  JogoDetalhe,
  MetaJogo,
  Nivel,
  OpcoesPerfil,
  Platina,
  ProximoPasso,
  RespostaEspecialista,
  ResultadoBusca,
  Resumo,
  ResumoRoteiro,
  RoteiroCompleto,
  SessaoCriada,
  Trofeu,
  TurnoConversa,
  Usuario,
  Video,
} from "./tipos";

// Sem NEXT_PUBLIC_API_URL, o app usa os dados de exemplo e uma conta local de demonstração.
const API = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");

export const usandoExemplo = !API;

const CHAVE_TOKEN = "rp_sessao";
const CHAVE_DEMO = "rp_demo_conta";
const ONLINE_ID = /^[A-Za-z][A-Za-z0-9_-]{2,15}$/;

export class ErroDaApi extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

// ---------- Token ----------

function ler(chave: string): string | null {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
}

function gravar(chave: string, valor: string | null) {
  try {
    if (valor === null) localStorage.removeItem(chave);
    else localStorage.setItem(chave, valor);
  } catch {
    // Sem armazenamento (modo privado restrito): a sessão vale só enquanto a página estiver aberta.
  }
}

export function temSessaoSalva(): boolean {
  return ler(CHAVE_TOKEN) !== null;
}

// Avisa o app quando o servidor diz que a sessão acabou (token vencido ou revogado).
export const EVENTO_SESSAO_EXPIRADA = "rp:sessao-expirada";

// Quanto esperar a API: a IA com busca na web (roteiro e perguntas) pode levar alguns minutos.
type Espera = boolean | "pesquisa";

async function pedir<T>(caminho: string, init?: RequestInit & { semToken?: boolean; demorado?: Espera }): Promise<T> {
  const token = ler(CHAVE_TOKEN);
  let resposta: Response;
  try {
    resposta = await fetch(`${API}${caminho}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token && !init?.semToken ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.headers ?? {}),
      },
      // A IA e a PSN podem levar mais tempo; o servidor desiste em 60 s, então esperamos um pouco mais.
      signal: AbortSignal.timeout(init?.demorado === "pesquisa" ? 290000 : init?.demorado ? 70000 : 25000),
    });
  } catch (erro) {
    if (erro instanceof DOMException && (erro.name === "TimeoutError" || erro.name === "AbortError")) {
      throw new ErroDaApi("Demorou mais que o normal para responder. Tente de novo em instantes.", 408);
    }
    throw new ErroDaApi("Sem conexão com o servidor. Confira sua internet e tente de novo.", 0);
  }
  if (resposta.status === 401 && !init?.semToken) {
    gravar(CHAVE_TOKEN, null);
    window.dispatchEvent(new Event(EVENTO_SESSAO_EXPIRADA));
  }
  if (!resposta.ok) {
    const corpo = await resposta.json().catch(() => null);
    const padrao = resposta.status === 429 ? "Muitas tentativas seguidas. Espere um minuto e tente de novo." : "Algo deu errado. Tente de novo.";
    // O limite por IP responde com um texto técnico em inglês; as mensagens da API em português vêm em "detail".
    const detalhe = typeof corpo?.detail === "string" && !corpo.detail.startsWith("Rate limit") ? corpo.detail : padrao;
    throw new ErroDaApi(detalhe, resposta.status);
  }
  if (resposta.status === 204) return undefined as T;
  return resposta.json() as Promise<T>;
}

// ---------- Conta de demonstração (sem servidor) ----------

type ContaDemo = Usuario & { senha: string };

function contaDemo(): ContaDemo | null {
  const bruto = ler(CHAVE_DEMO);
  try {
    return bruto ? (JSON.parse(bruto) as ContaDemo) : null;
  } catch {
    return null;
  }
}

function salvarDemo(conta: ContaDemo | null) {
  gravar(CHAVE_DEMO, conta ? JSON.stringify(conta) : null);
}

function semSenha({ senha: _, ...usuario }: ContaDemo): Usuario {
  return usuario;
}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------- Conta ----------

export async function cadastrar(dados: { nome: string; email: string; senha: string }): Promise<Usuario> {
  if (!API) {
    await esperar(300);
    const conta: ContaDemo = { id: 1, nome: dados.nome.trim(), email: dados.email.trim().toLowerCase(), psn_online_id: null, plano: "gratis", senha: dados.senha };
    salvarDemo(conta);
    gravar(CHAVE_TOKEN, "demo");
    return semSenha(conta);
  }
  const sessao = await pedir<SessaoCriada>("/auth/cadastro", { method: "POST", body: JSON.stringify(dados), semToken: true });
  gravar(CHAVE_TOKEN, sessao.token);
  return sessao.usuario;
}

export async function entrar(dados: { email: string; senha: string }): Promise<Usuario> {
  if (!API) {
    await esperar(300);
    const email = dados.email.trim().toLowerCase();
    const salva = contaDemo();
    if (salva && salva.email === email && salva.senha !== dados.senha) {
      throw new ErroDaApi("E-mail ou senha incorretos.", 401);
    }
    const conta = salva && salva.email === email ? salva : { id: 1, nome: email.split("@")[0], email, psn_online_id: null, plano: "gratis" as const, senha: dados.senha };
    salvarDemo(conta);
    gravar(CHAVE_TOKEN, "demo");
    return semSenha(conta);
  }
  const sessao = await pedir<SessaoCriada>("/auth/entrar", { method: "POST", body: JSON.stringify(dados), semToken: true });
  gravar(CHAVE_TOKEN, sessao.token);
  return sessao.usuario;
}

export async function sair(): Promise<void> {
  if (API && temSessaoSalva()) await pedir<void>("/auth/sair", { method: "POST" }).catch(() => undefined);
  gravar(CHAVE_TOKEN, null);
}

export async function buscarEu(): Promise<Usuario | null> {
  if (!temSessaoSalva()) return null;
  if (!API) {
    const conta = contaDemo();
    return conta ? semSenha(conta) : null;
  }
  try {
    return await pedir<Usuario>("/eu");
  } catch (e) {
    if (e instanceof ErroDaApi && e.status === 401) return null;
    throw e;
  }
}

export async function conectarPsn(onlineId: string): Promise<Usuario> {
  const id = onlineId.trim();
  if (!ONLINE_ID.test(id)) {
    throw new ErroDaApi("A ID tem de 3 a 16 caracteres, começa com letra e usa só letras, números, - e _.", 422);
  }
  if (!API) {
    await esperar(500);
    const conta = contaDemo();
    if (!conta) throw new ErroDaApi("Entre na sua conta para continuar.", 401);
    const atualizada = { ...conta, psn_online_id: id };
    salvarDemo(atualizada);
    return semSenha(atualizada);
  }
  return pedir<Usuario>("/eu/psn", { method: "PUT", body: JSON.stringify({ online_id: id }) });
}

export async function excluirConta(senha: string): Promise<void> {
  if (!API) {
    const conta = contaDemo();
    if (conta && conta.senha !== senha) throw new ErroDaApi("Senha incorreta.", 403);
    salvarDemo(null);
    gravar(CHAVE_TOKEN, null);
    return;
  }
  await pedir<void>("/eu", { method: "DELETE", body: JSON.stringify({ senha }) });
  gravar(CHAVE_TOKEN, null);
}

// ---------- Troféus e guias (sempre da conta logada) ----------

export async function buscarJogos(): Promise<Jogo[]> {
  if (!API) return jogosExemplo;
  return pedir<Jogo[]>("/eu/jogos", { demorado: true }); // PSN fria pode levar mais de 25 s
}

// O servidor guarda o passo de cada jogo e só pede um novo à IA quando os troféus do jogo mudam na PSN
// (ou com novo: true, em "Marcar como feito"). Chamar ao abrir o guia é barato.
export async function buscarProximoPasso(params: {
  jogoId: string;
  capitulo?: string;
  pergunta?: string;
  indiceExemplo?: number;
  novo?: boolean;
}): Promise<ProximoPasso> {
  if (!API) return passosExemplo[(params.indiceExemplo ?? 0) % passosExemplo.length];
  const passo = await pedir<ProximoPasso>("/guia/proximo-passo", {
    method: "POST",
    demorado: true,
    body: JSON.stringify({
      jogo_id: params.jogoId,
      capitulo: params.capitulo,
      pergunta: params.pergunta?.slice(0, 500),
      feitos: passosFeitos(params.jogoId),
      novo: params.novo ?? false,
    }),
  });
  if (!params.pergunta) lembrarPasso(params.jogoId, passo);
  return passo;
}

// Sobe quando a IA do próximo passo melhora: os passos guardados antes são pedidos de novo uma vez.
export const CHAVE_PASSO = "rp_passo3_";

// O último próximo passo fica guardado no aparelho: abrir o guia de novo não gasta a IA.
export function lembrarPasso(jogoId: string, passo: ProximoPasso) {
  gravar(`${CHAVE_PASSO}${jogoId}`, JSON.stringify(passo));
}

export function passoGuardado(jogoId: string): ProximoPasso | null {
  if (!API) return null;
  try {
    const salvo = JSON.parse(ler(`${CHAVE_PASSO}${jogoId}`) ?? "null") as ProximoPasso | null;
    return salvo && typeof salvo.titulo === "string" ? salvo : null;
  } catch {
    return null;
  }
}

export function ultimoPasso(jogoId: string): string | null {
  if (!API) return passosExemplo[0].titulo;
  return passoGuardado(jogoId)?.titulo ?? null;
}

// Passos marcados como feitos vão para a IA não repetir (os 8 mais recentes).
export function passosFeitos(jogoId: string): string[] {
  try {
    const lista = JSON.parse(ler(`rp_feitos_${jogoId}`) ?? "[]") as unknown;
    return Array.isArray(lista) ? lista.filter((t): t is string => typeof t === "string").slice(-8) : [];
  } catch {
    return [];
  }
}

export function marcarPassoFeito(jogoId: string, titulo: string) {
  const lista = [...passosFeitos(jogoId), titulo.slice(0, 120)].slice(-8);
  gravar(`rp_feitos_${jogoId}`, JSON.stringify(lista));
  gravar(`${CHAVE_PASSO}${jogoId}`, null);
}

export async function buscarTrofeus(jogoId: string): Promise<Trofeu[]> {
  if (!API) return roteiroExemplo.flatMap((e) => e.trofeus);
  return pedir<Trofeu[]>(`/eu/jogos/${encodeURIComponent(jogoId)}/trofeus`);
}

// ---------- Metadados, busca, perfil e progresso ----------

const temasExemplo: Record<string, Pick<MetaJogo, "tema" | "cor_base" | "cor_destaque">> = {
  NPWR99999_00: { tema: "fantasia", cor_base: "#0f1e33", cor_destaque: "#9ccbff" },
  NPWR99997_00: { tema: "narrativa", cor_base: "#0c2a2a", cor_destaque: "#6fe0c8" },
  NPWR99998_00: { tema: "retro", cor_base: "#22143a", cor_destaque: "#c59bff" },
};

function metaExemplo(jogo: Jogo): MetaJogo {
  const tema = temasExemplo[jogo.id] ?? { tema: jogo.tema ?? "padrao", cor_base: jogo.cor_base ?? "#141824", cor_destaque: jogo.cor_destaque ?? "#8ec2ff" };
  return { nome: jogo.nome, jogo_id: jogo.id, titulo_id: jogo.titulo_id, capa: jogo.capa, fundo: jogo.fundo, generos: ["Aventura"], ...tema };
}

export async function buscarMeta(jogoId: string): Promise<MetaJogo> {
  if (!API) {
    const jogo = jogosExemplo.find((j) => j.id === jogoId) ?? jogosExemplo[0];
    return metaExemplo(jogo);
  }
  return pedir<MetaJogo>(`/eu/jogos/${encodeURIComponent(jogoId)}/meta`, { demorado: true });
}

export async function buscarResumo(): Promise<Resumo> {
  if (!API) {
    return {
      xp: 3105, nivel: 8, faixa: "Pedra bruta", xp_nivel: 2940, xp_proximo: 3840, platinas: 3, jogos: 5, trofeus: 197, horas: 200,
      quase_la: [
        { jogo_id: "NPWR99999_00", nome: "Lâmina do Norte", progresso: 71, faltam: 12 },
        { jogo_id: "NPWR99998_00", nome: "Órbita 7", progresso: 10, faltam: 45 },
      ],
      proxima_conquista: { titulo: "10 platinas", meta: 10, atual: 3 },
      psn: { nivel: 312, progresso: 46, tier: 4, trofeus: { bronze: 610, prata: 160, ouro: 42, platina: 3 } },
      contagem: { bronze: 150, prata: 36, ouro: 9, platina: 3 },
      horas_por_jogo: [
        { jogo_id: "NPWR99996_00", nome: "Lâmina do Norte II", horas: 61, platinado: true, progresso: 100 },
        { jogo_id: "NPWR99999_00", nome: "Lâmina do Norte", horas: 52, platinado: false, progresso: 71 },
        { jogo_id: "NPWR99997_00", nome: "Cidade Submersa", horas: 41, platinado: true, progresso: 100 },
        { jogo_id: "NPWR99995_00", nome: "Maré Alta", horas: 34, platinado: true, progresso: 100 },
        { jogo_id: "NPWR99998_00", nome: "Órbita 7", horas: 12, platinado: false, progresso: 10 },
      ],
      media_conclusao: 76,
      jogos_completos: 3,
      molduras: [
        { id: "pedra", nome: "Pedra bruta", requisito: "Sempre disponível", desbloqueada: true },
        { id: "bronze", nome: "Bronze", requisito: "100 troféus", desbloqueada: true },
        { id: "prata", nome: "Lapidada", requisito: "Nível 10", desbloqueada: false },
        { id: "ouro", nome: "Facetada", requisito: "Nível 25", desbloqueada: false },
        { id: "platina", nome: "Platina", requisito: "10 platinas", desbloqueada: false },
        { id: "diamante", nome: "Diamante", requisito: "Nível 50", desbloqueada: false },
        { id: "lenda", nome: "Lenda", requisito: "50 platinas", desbloqueada: false },
      ],
    };
  }
  return pedir<Resumo>("/eu/resumo", { demorado: true });
}

export async function buscarPlatinas(): Promise<{ platinas: Platina[]; completo: boolean }> {
  if (!API) {
    const platinados = jogosExemplo.filter((j) => j.conquistados.platina > 0 || j.progresso === 100);
    return {
      completo: true,
      platinas: platinados.map((j) => ({
        jogo_id: j.id,
        nome: j.nome,
        data: j.atualizado_em ?? "2026-09-02T00:00:00Z",
        horas: j.horas ?? null,
        trofeus: j.total.bronze + j.total.prata + j.total.ouro + j.total.platina,
        meta: metaExemplo(j),
      })),
    };
  }
  return pedir("/eu/platinas", { demorado: true });
}

export async function buscarNaLoja(termo: string): Promise<ResultadoBusca[]> {
  const q = termo.trim();
  if (q.length < 2) return [];
  if (!API) {
    const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const alvo = semAcento(q);
    return [
      { titulo_id: "PPSA99999", nome: "Lâmina do Norte", plataformas: ["PS5"], plataforma: "PS5", na_biblioteca: true },
      { titulo_id: "PPSA99990", nome: "Lâmina do Norte II", plataformas: ["PS5"], plataforma: "PS5", na_biblioteca: true },
      { titulo_id: "CUSA99997", nome: "Cidade Submersa", plataformas: ["PS4", "PS5"], plataforma: "PS4", na_biblioteca: true },
      { titulo_id: "PPSA99996", nome: "Maré Alta", plataformas: ["PS5"], plataforma: "PS5", na_biblioteca: false },
    ].filter((r) => semAcento(r.nome).includes(alvo));
  }
  return pedir<ResultadoBusca[]>(`/jogos/buscar?q=${encodeURIComponent(q.slice(0, 60))}`, { demorado: true });
}

export async function buscarJogoPeloTitulo(tituloId: string): Promise<JogoDetalhe> {
  if (!/^[A-Z]{4}\d{5}$/.test(tituloId)) throw new ErroDaApi("Jogo inválido.", 422);
  if (!API) {
    const doJogador = jogosExemplo.find((j) => j.titulo_id === tituloId);
    const nomes: Record<string, string> = { PPSA99996: "Maré Alta: Edição Completa" };
    const jogo: Jogo = doJogador ?? {
      id: `NPWR${tituloId.slice(4)}_00`,
      nome: nomes[tituloId] ?? "Jogo da busca",
      plataforma: tituloId.startsWith("CUSA") ? "PS4" : "PS5",
      progresso: 0,
      conquistados: { bronze: 0, prata: 0, ouro: 0, platina: 0 },
      total: { bronze: 8, prata: 2, ouro: 1, platina: 1 },
    };
    const trofeus = roteiroExemplo.flatMap((e) => e.trofeus).map((t) => (doJogador ? t : { ...t, conquistado: false, progresso: null }));
    return { jogo, meta: metaExemplo(jogo), trofeus, na_biblioteca: Boolean(doJogador) };
  }
  return pedir<JogoDetalhe>(`/jogos/titulo/${tituloId}`, { demorado: true });
}

export async function buscarOpcoesPerfil(): Promise<OpcoesPerfil> {
  if (!API) return { avatares: [], fundos: [], completo: true };
  return pedir<OpcoesPerfil>("/eu/perfil/opcoes", { demorado: true });
}

export async function salvarPerfil(dados: {
  avatar_url?: string | null;
  fundo_url?: string | null;
  bio?: string | null;
  moldura?: string | null;
  vitrine?: string[];
}): Promise<Usuario> {
  if (!API) {
    const conta = contaDemo();
    if (!conta) throw new ErroDaApi("Entre na sua conta para continuar.", 401);
    const atualizada = { ...conta, ...dados };
    salvarDemo(atualizada);
    return semSenha(atualizada);
  }
  return pedir<Usuario>("/eu/perfil", { method: "PUT", body: JSON.stringify(dados) });
}

const ORDEM: Nivel[] = ["bronze", "prata", "ouro", "platina"];

interface RoteiroDaApi {
  tipo: "completo" | "geral";
  resumo: {
    dificuldade: number | null;
    tempo_estimado: string | null;
    jogadas: number | null;
    perdiveis: number;
    online: boolean;
    dicas?: string[];
  };
  etapas: {
    numero: number;
    titulo: string;
    descricao: string;
    horas?: string | null;
    onde?: string | null;
    trofeus: { id: number; como: string; perdivel: boolean; categoria?: Categoria; com_bug?: boolean }[];
  }[];
  saber?: SecaoGuia[];
  fontes?: Fonte[];
  videos?: Video[];
}

// Junta o roteiro da IA com os troféus do jogador, no formato que a tela usa.
export async function buscarRoteiro(jogoId: string, trofeusDoJogo?: Trofeu[]): Promise<RoteiroCompleto> {
  if (!API) return { resumo: resumoExemplo, etapas: roteiroExemplo, fontes: fontesExemplo, videos: videosExemplo };
  const [roteiro, trofeus] = await Promise.all([
    pedir<RoteiroDaApi>("/guia/roteiro", { method: "POST", body: JSON.stringify({ jogo_id: jogoId }), demorado: "pesquisa" }),
    trofeusDoJogo ? Promise.resolve(trofeusDoJogo) : buscarTrofeus(jogoId),
  ]);
  const porId = new Map(trofeus.map((t) => [t.id, t]));
  const etapas = roteiro.etapas.map((etapa) => {
    const lista = etapa.trofeus
      .map(({ id, como, perdivel, categoria, com_bug }): Trofeu | null => {
        const t = porId.get(id);
        return t ? { ...t, como, categoria, com_bug, perdivel: perdivel || t.perdivel } : null;
      })
      .filter((t): t is Trofeu => t !== null);
    const nivel = lista.reduce<Nivel>((maior, t) => (ORDEM.indexOf(t.nivel) > ORDEM.indexOf(maior) ? t.nivel : maior), "bronze");
    return {
      numero: etapa.numero,
      titulo: etapa.titulo,
      descricao: etapa.descricao,
      nivel,
      feitos: lista.filter((t) => t.conquistado).length,
      total: lista.length,
      trofeus: lista,
      horas: etapa.horas ?? null,
      onde: etapa.onde ?? null,
    };
  });
  const r = roteiro.resumo;
  return {
    resumo: {
      dificuldade: r.dificuldade ?? 0,
      tempo: r.tempo_estimado ?? "—",
      jogadas: r.jogadas ?? 1,
      perdiveis: r.perdiveis,
      online: r.online,
      dicas: r.dicas ?? [],
    },
    saber: roteiro.saber ?? [],
    etapas,
    fontes: roteiro.fontes ?? [],
    videos: roteiro.videos ?? [],
  };
}

// Pergunta livre ao Especialista: ele pesquisa em sites de troféus e no YouTube e responde em detalhe.
export async function perguntarAoEspecialista(params: {
  jogoId: string;
  pergunta: string;
  capitulo?: string;
  conversa?: TurnoConversa[]; // turnos anteriores do bate-papo (os 3 últimos vão para a IA)
}): Promise<RespostaEspecialista> {
  const pergunta = params.pergunta.trim().slice(0, 1000);
  if (pergunta.length < 3) throw new ErroDaApi("Escreva a sua dúvida com um pouco mais de detalhe.", 422);
  if (!API) return respostaExemplo;
  return pedir<RespostaEspecialista>("/guia/pergunta", {
    method: "POST",
    demorado: "pesquisa",
    body: JSON.stringify({
      jogo_id: params.jogoId,
      pergunta,
      capitulo: params.capitulo,
      conversa: (params.conversa ?? []).slice(-3).map((t) => ({ pergunta: t.pergunta.slice(0, 1000), resposta: t.resposta.slice(0, 2000) })),
    }),
  });
}

// ---------- Guia de cada troféu ----------

const guiasAbertos = new Map<string, GuiaTrofeu>();

// Página completa de um troféu. Já escrita, volta na hora. Se outro pedido deste jogo estiver escrevendo
// (409), espera a vez: muitas vezes a página pedida sai junto.
export async function buscarGuiaTrofeu(jogoId: string, trofeu: Trofeu, vivo: () => boolean = () => true): Promise<GuiaTrofeu> {
  const chave = `${jogoId}:${trofeu.id}`;
  const pronto = guiasAbertos.get(chave);
  if (pronto) return pronto;
  if (!API) {
    return {
      id: trofeu.id, resumo: trofeu.descricao, tempo: "40 min", dificuldade: 3, quando: "A partir do capítulo 3",
      texto: "Página de exemplo, escrita para a demonstração.\n\nCom o servidor ligado, aqui entram a estratégia e os erros comuns.",
      passos: ["Abra o mapa e marque a **Ponte de Gelo**.", "Pegue o primeiro atrás da cachoeira."],
      listas: [{ titulo: "Colecionáveis da ponte", contagem: "3 de 3", itens: [{ nome: "Runa da cachoeira", onde: "Atrás da queda-d'água" }, { nome: "Runa do guarda", onde: "Baú na torre leste" }] }],
      dicas: ["Faça junto com a missão do ferreiro."], avisos: [], relacionados: [], videos: [], fontes: [],
    };
  }
  for (let tentativa = 0; ; tentativa++) {
    try {
      const guia = await pedir<GuiaTrofeu>("/guia/trofeu", {
        method: "POST",
        body: JSON.stringify({ jogo_id: jogoId, trofeu_id: trofeu.id }),
        demorado: "pesquisa",
      });
      guiasAbertos.set(chave, guia);
      return guia;
    } catch (erro) {
      if (!(erro instanceof ErroDaApi) || erro.status !== 409 || tentativa >= 20 || !vivo()) throw erro;
      await esperar(12000);
    }
  }
}
