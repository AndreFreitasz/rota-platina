// Quais platinas já foram celebradas neste aparelho. No primeiro acesso, as antigas entram como já celebradas
// (a celebração automática é só para platinas novas).
const CHAVE = "rp_celebradas";

function ler(): string[] | null {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (bruto === null) return null;
    const lista = JSON.parse(bruto) as unknown;
    return Array.isArray(lista) ? lista.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return null;
  }
}

function gravar(ids: string[]) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(ids.slice(-2000)));
  } catch {
    /* sem armazenamento: só não lembra */
  }
}

export function platinasNovas(platinados: string[]): string[] {
  const vistas = ler();
  if (vistas === null) {
    gravar(platinados);
    return [];
  }
  const conjunto = new Set(vistas);
  return platinados.filter((id) => !conjunto.has(id));
}

export function marcarCelebrada(id: string) {
  const vistas = ler();
  // Antes do primeiro Início não há lista: quem a cria é platinasNovas, já com todas as platinas antigas.
  if (vistas === null) return;
  if (!vistas.includes(id)) gravar([...vistas, id]);
}
