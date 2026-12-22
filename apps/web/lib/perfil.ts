import { perfilExemplo } from "./exemplo";
import type { Jogo } from "./tipos";

export type DadosPerfil = Omit<typeof perfilExemplo, "nome" | "onlineId" | "bio"> & { temHoras: boolean };

const CORES = ["#1D3557", "#2B3A55", "#3A2B2B", "#0E3B3A", "#3D3420", "#2E2A47"];
const MARCOS = [1, 10, 25, 50, 100, 250];

function mesAno(data?: string | null): string {
  if (!data) return "";
  return new Date(data).toLocaleDateString("pt-BR", { month: "short", year: "numeric" });
}

// Perfil montado a partir dos jogos reais da conta. As horas vêm das estatísticas da PSN (só PS5).
export function montarPerfil(jogos: Jogo[]): DadosPerfil {
  const platinados = jogos.filter((j) => j.conquistados.platina > 0);
  const total = platinados.length;
  // As duas últimas conquistas de quantidade já feitas e a próxima da fila.
  const proximo = MARCOS.find((m) => m > total);
  const marcos = [...MARCOS.filter((m) => m <= total).slice(-2), ...(proximo ? [proximo] : [])];
  const conquistas = marcos.map((m) => ({
      titulo: m === 1 ? "Primeira platina" : `${m} platinas`,
      detalhe: m <= total ? "Desbloqueada" : `${total} de ${m}`,
      feito: m <= total,
      progresso: m <= total ? undefined : total / m,
    }));

  const comHoras = jogos.filter((j) => (j.horas ?? 0) >= 1).sort((a, b) => (b.horas ?? 0) - (a.horas ?? 0));
  const horas = Math.round(comHoras.reduce((soma, j) => soma + (j.horas ?? 0), 0));

  return {
    platinas: total,
    jogos: jogos.length,
    horas,
    temHoras: comHoras.length > 0,
    estante: platinados.slice(0, 12).map((j, i) => ({
      nome: j.nome,
      data: mesAno(j.atualizado_em),
      nova: i === 0,
      cor: CORES[i % CORES.length],
    })),
    conquistas,
    horasPorJogo: comHoras.slice(0, 8).map((j) => ({ nome: j.nome, horas: Math.round(j.horas ?? 0), platinado: j.conquistados.platina > 0 })),
  };
}
