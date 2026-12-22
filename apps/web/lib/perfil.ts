import type { HorasJogo, Jogo, Moldura, Platina } from "./tipos";

// Metais da rota, da pedra bruta ao diamante. "lenda" é a rota inteira (bronze → platina).
export type Metal = "pedra" | "bronze" | "prata" | "ouro" | "platina" | "diamante" | "lenda";
export type IdMoldura = Metal;
export const MOLDURAS: readonly IdMoldura[] = ["pedra", "bronze", "prata", "ouro", "platina", "diamante", "lenda"];
export const NOME_MOLDURA: Record<IdMoldura, string> = {
  pedra: "Pedra bruta",
  bronze: "Bronze",
  prata: "Lapidada",
  ouro: "Facetada",
  platina: "Platina",
  diamante: "Diamante",
  lenda: "Lenda",
};

// ---------- Conquistas (medalhas) ----------

export type FamiliaMedalha = "platinas" | "trofeus" | "horas";

export interface Medalha {
  id: string;
  familia: FamiliaMedalha;
  marco: number;
  metal: Metal;
  titulo: string;
  marcoCurto: string; // o que vai gravado na medalha: "25", "1.000", "500"
  feita: boolean;
  atual: number;
  progresso: number; // 0 a 1
  detalhe: string; // "Conquistada" ou "13 de 25"
}

// Cada família sobe os degraus da rota. Platinas chegam ao diamante.
export const MARCOS: Record<FamiliaMedalha, readonly (readonly [number, Metal])[]> = {
  platinas: [[1, "bronze"], [10, "prata"], [25, "ouro"], [50, "platina"], [100, "diamante"]],
  trofeus: [[100, "bronze"], [500, "prata"], [1000, "ouro"], [2500, "platina"]],
  horas: [[100, "bronze"], [500, "prata"], [1000, "ouro"]],
};

export const NOME_FAMILIA: Record<FamiliaMedalha, string> = { platinas: "Platinas", trofeus: "Troféus", horas: "Horas jogadas" };

const numero = (n: number) => Math.floor(n).toLocaleString("pt-BR");

function titulo(familia: FamiliaMedalha, marco: number): string {
  if (familia === "platinas") return marco === 1 ? "Primeira platina" : `${numero(marco)} platinas`;
  if (familia === "trofeus") return `${numero(marco)} troféus`;
  return `${numero(marco)} horas`;
}

// Medalhas das três famílias. Sem horas da PSN (só PS5 informa), a família de horas não aparece.
export function montarMedalhas(dados: { platinas: number; trofeus: number; horas?: number | null }): Partial<Record<FamiliaMedalha, Medalha[]>> {
  const atuais: Record<FamiliaMedalha, number | null> = {
    platinas: Math.max(0, dados.platinas),
    trofeus: Math.max(0, dados.trofeus),
    horas: dados.horas && dados.horas > 0 ? dados.horas : null,
  };
  const resultado: Partial<Record<FamiliaMedalha, Medalha[]>> = {};
  for (const familia of Object.keys(MARCOS) as FamiliaMedalha[]) {
    const atual = atuais[familia];
    if (atual === null) continue;
    resultado[familia] = MARCOS[familia].map(([marco, metal]) => {
      const feita = atual >= marco;
      const unidade = familia === "horas" ? " h" : "";
      return {
        id: `${familia}-${marco}`,
        familia,
        marco,
        metal,
        titulo: titulo(familia, marco),
        marcoCurto: numero(marco),
        feita,
        atual,
        progresso: feita ? 1 : Math.min(1, atual / marco),
        detalhe: feita ? "Conquistada" : `${numero(atual)} de ${numero(marco)}${unidade}`,
      };
    });
  }
  return resultado;
}

// ---------- Dados do perfil a partir dos jogos ----------

export interface LinhaHoras {
  jogo_id: string;
  nome: string;
  horas: number;
  capa?: string | null;
  platinado: boolean;
  progresso: number;
  cor?: string | null; // destaque do jogo, para a barra
}

export interface DadosPerfil {
  platinas: number;
  jogos: number;
  trofeus: number;
  horas: number;
  temHoras: boolean;
  jogosCompletos: number;
  mediaConclusao: number;
  horasPorJogo: LinhaHoras[];
}

const soma = (c: Jogo["conquistados"]) => c.bronze + c.prata + c.ouro + c.platina;

// Perfil montado a partir dos jogos da conta. As horas vêm das estatísticas da PSN (só PS5).
export function montarPerfil(jogos: Jogo[]): DadosPerfil {
  const comHoras = jogos.filter((j) => (j.horas ?? 0) >= 1).sort((a, b) => (b.horas ?? 0) - (a.horas ?? 0));
  return {
    platinas: jogos.filter((j) => j.conquistados.platina > 0).length,
    jogos: jogos.length,
    trofeus: jogos.reduce((t, j) => t + soma(j.conquistados), 0),
    horas: Math.round(comHoras.reduce((t, j) => t + (j.horas ?? 0), 0)),
    temHoras: comHoras.length > 0,
    jogosCompletos: jogos.filter((j) => j.progresso >= 100).length,
    mediaConclusao: jogos.length ? Math.round(jogos.reduce((t, j) => t + j.progresso, 0) / jogos.length) : 0,
    horasPorJogo: comHoras.slice(0, 10).map((j) => linhaDoJogo(j)),
  };
}

function linhaDoJogo(j: Jogo): LinhaHoras {
  return {
    jogo_id: j.id,
    nome: j.nome,
    horas: Math.round(j.horas ?? 0),
    capa: j.capa ?? j.icone ?? null,
    platinado: j.conquistados.platina > 0,
    progresso: j.progresso,
    cor: j.cor_destaque ?? null,
  };
}

// O ranking da API (top 10) ganha a cor e, se faltar, a capa do jogo da biblioteca.
export function juntarHoras(daApi: HorasJogo[] | undefined, jogos: Jogo[]): LinhaHoras[] | null {
  if (!daApi?.length) return null;
  const porId = new Map(jogos.map((j) => [j.id, j]));
  return daApi.map((h) => {
    const j = porId.get(h.jogo_id);
    return { ...h, horas: Math.round(h.horas), capa: h.capa ?? j?.capa ?? j?.icone ?? null, cor: j?.cor_destaque ?? null };
  });
}

// ---------- Moldura da foto ----------

const ehMoldura = (id: unknown): id is IdMoldura => typeof id === "string" && (MOLDURAS as readonly string[]).includes(id);

// A escolhida (se ainda valer); sem escolha, a melhor já desbloqueada; sem dados, a pedra bruta.
export function molduraDoPerfil(escolhida: string | null | undefined, molduras?: Moldura[]): IdMoldura {
  const liberadas = molduras?.filter((m) => m.desbloqueada).map((m) => m.id).filter(ehMoldura);
  if (ehMoldura(escolhida) && (!liberadas || liberadas.includes(escolhida))) return escolhida;
  if (liberadas?.length) return [...liberadas].sort((a, b) => MOLDURAS.indexOf(b) - MOLDURAS.indexOf(a))[0];
  return "pedra";
}

// ---------- Vitrine e estante ----------

// "set. 2026": mês e ano de uma data da PSN (vazio se não der para ler).
export function mesAno(data?: string | null): string {
  if (!data) return "";
  const d = new Date(data);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("pt-BR", { month: "short", year: "numeric" }).replace(" de ", " ");
}

export const LIMITE_VITRINE = 3;

const recentes = (platinas: Platina[]) => [...platinas].sort((a, b) => (b.data ?? "").localeCompare(a.data ?? ""));

// As platinas escolhidas, na ordem escolhida. Sem escolha, as 3 mais recentes (e a tela avisa).
export function montarVitrine(ids: string[] | null | undefined, platinas: Platina[]): { itens: Platina[]; automatica: boolean } {
  const porId = new Map(platinas.map((p) => [p.jogo_id, p]));
  const escolhidas = (ids ?? []).map((id) => porId.get(id)).filter((p): p is Platina => Boolean(p)).slice(0, LIMITE_VITRINE);
  if (escolhidas.length) return { itens: escolhidas, automatica: false };
  return { itens: recentes(platinas).slice(0, LIMITE_VITRINE), automatica: true };
}

// Liga e desliga uma platina na vitrine, sem passar de 3 e sem repetir.
export function alternarVitrine(atual: string[], id: string): string[] {
  if (atual.includes(id)) return atual.filter((x) => x !== id);
  if (atual.length >= LIMITE_VITRINE) return atual;
  return [...atual, id];
}

const MARCOS_ESTANTE = [1, 10, 25, 50, 100, 250, 500];

// Qual platina foi a 1ª, a 10ª, a 25ª…: o troféu daquele jogo ganha a fita do marco.
export function marcosDaEstante(platinas: Platina[]): Map<string, number> {
  const ordem = [...platinas].sort((a, b) => (a.data ?? "").localeCompare(b.data ?? ""));
  const marcos = new Map<string, number>();
  ordem.forEach((p, i) => {
    if (MARCOS_ESTANTE.includes(i + 1)) marcos.set(p.jogo_id, i + 1);
  });
  return marcos;
}

// ---------- Nível da PSN ----------

// Faixas do console: 1–3 bronze, 4–6 prata, 7–9 ouro, 10 platina (nível 999).
export function metalDoTier(tier: number): "bronze" | "prata" | "ouro" | "platina" {
  const t = Math.min(10, Math.max(1, Math.round(tier) || 1));
  return t >= 10 ? "platina" : t >= 7 ? "ouro" : t >= 4 ? "prata" : "bronze";
}

export function nomeDoTier(tier: number): string {
  const t = Math.min(10, Math.max(1, Math.round(tier) || 1));
  if (t === 10) return "Platina";
  const nome = { bronze: "Bronze", prata: "Prata", ouro: "Ouro", platina: "Platina" }[metalDoTier(t)];
  return `${nome} ${["I", "II", "III"][(t - 1) % 3]}`;
}

// Faixa do nível do Rota → pedra da rota.
export const PEDRA_DA_FAIXA: Record<string, "bronze" | "prata" | "ouro" | "platina"> = {
  "Pedra bruta": "bronze",
  Lapidada: "prata",
  Facetada: "ouro",
  Diamante: "platina",
};
