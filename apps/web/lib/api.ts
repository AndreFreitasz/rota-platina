import { jogosExemplo, passosExemplo, resumoExemplo, roteiroExemplo } from "./exemplo";
import type { EtapaRoteiro, Jogo, Nivel, ProximoPasso, ResumoRoteiro, SessaoCriada, Trofeu, Usuario } from "./tipos";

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

async function pedir<T>(caminho: string, init?: RequestInit & { semToken?: boolean; demorado?: boolean }): Promise<T> {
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
      signal: AbortSignal.timeout(init?.demorado ? 70000 : 25000),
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
  return pedir<Jogo[]>("/eu/jogos");
}

export async function buscarProximoPasso(params: {
  jogoId: string;
  capitulo?: string;
  pergunta?: string;
  indiceExemplo?: number;
}): Promise<ProximoPasso> {
  if (!API) return passosExemplo[(params.indiceExemplo ?? 0) % passosExemplo.length];
  const passo = await pedir<ProximoPasso>("/guia/proximo-passo", {
    method: "POST",
    demorado: true,
    body: JSON.stringify({ jogo_id: params.jogoId, capitulo: params.capitulo, pergunta: params.pergunta?.slice(0, 500) }),
  });
  if (!params.pergunta) lembrarPasso(params.jogoId, passo);
  return passo;
}

// O Início mostra o último próximo passo visto, sem gastar uma chamada à IA.
export function lembrarPasso(jogoId: string, passo: ProximoPasso) {
  gravar(`rp_passo_${jogoId}`, JSON.stringify({ titulo: passo.titulo }));
}

export function ultimoPasso(jogoId: string): string | null {
  if (!API) return passosExemplo[0].titulo;
  try {
    return (JSON.parse(ler(`rp_passo_${jogoId}`) ?? "null") as { titulo: string } | null)?.titulo ?? null;
  } catch {
    return null;
  }
}

const ORDEM: Nivel[] = ["bronze", "prata", "ouro", "platina"];

interface RoteiroDaApi {
  tipo: "completo" | "geral";
  resumo: { dificuldade: number | null; tempo_estimado: string | null; jogadas: number | null; perdiveis: number; online: boolean };
  etapas: { numero: number; titulo: string; descricao: string; trofeus: number[] }[];
}

// Junta o roteiro da IA com os troféus do jogador, no formato que a tela usa.
export async function buscarRoteiro(jogoId: string): Promise<{ resumo: ResumoRoteiro; etapas: EtapaRoteiro[] }> {
  if (!API) return { resumo: resumoExemplo, etapas: roteiroExemplo };
  const [roteiro, trofeus] = await Promise.all([
    pedir<RoteiroDaApi>("/guia/roteiro", { method: "POST", body: JSON.stringify({ jogo_id: jogoId }), demorado: true }),
    pedir<Trofeu[]>(`/eu/jogos/${encodeURIComponent(jogoId)}/trofeus`),
  ]);
  const porId = new Map(trofeus.map((t) => [t.id, t]));
  const etapas = roteiro.etapas.map((etapa) => {
    const lista = etapa.trofeus.map((id) => porId.get(id)).filter((t): t is Trofeu => Boolean(t));
    const nivel = lista.reduce<Nivel>((maior, t) => (ORDEM.indexOf(t.nivel) > ORDEM.indexOf(maior) ? t.nivel : maior), "bronze");
    return {
      numero: etapa.numero,
      titulo: etapa.titulo,
      descricao: etapa.descricao,
      nivel,
      feitos: lista.filter((t) => t.conquistado).length,
      total: lista.length,
      trofeus: lista,
    };
  });
  const r = roteiro.resumo;
  return {
    resumo: { dificuldade: r.dificuldade ?? 0, tempo: r.tempo_estimado ?? "—", jogadas: r.jogadas ?? 1, perdiveis: r.perdiveis, online: r.online },
    etapas,
  };
}
