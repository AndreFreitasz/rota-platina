import { jogosExemplo, passosExemplo } from "./exemplo";
import type { Jogo, ProximoPasso } from "./tipos";

// Sem NEXT_PUBLIC_API_URL, o app usa os dados de exemplo (bom para design e testes).
const API = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");

export const usandoExemplo = !API;

async function pedir<T>(caminho: string, init?: RequestInit): Promise<T> {
  const resposta = await fetch(`${API}${caminho}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    signal: AbortSignal.timeout(15000),
  });
  if (resposta.status === 429) throw new Error("Muitas perguntas seguidas. Espere um pouco e tente de novo.");
  if (!resposta.ok) throw new Error((await resposta.json().catch(() => null))?.detail ?? "Algo deu errado.");
  return resposta.json() as Promise<T>;
}

export async function buscarJogos(onlineId: string): Promise<Jogo[]> {
  if (!API) return jogosExemplo;
  return pedir<Jogo[]>(`/jogadores/${encodeURIComponent(onlineId)}/jogos`);
}

export async function buscarProximoPasso(params: {
  onlineId: string;
  jogoId: string;
  capitulo?: string;
  pergunta?: string;
  indiceExemplo?: number;
}): Promise<ProximoPasso> {
  if (!API) return passosExemplo[(params.indiceExemplo ?? 0) % passosExemplo.length];
  return pedir<ProximoPasso>("/guia/proximo-passo", {
    method: "POST",
    body: JSON.stringify({
      online_id: params.onlineId,
      jogo_id: params.jogoId,
      capitulo: params.capitulo,
      pergunta: params.pergunta?.slice(0, 500),
    }),
  });
}
