// Geometria das pedras lapidadas: molduras da foto, medalhas e troféus por jogo.
// Cada faceta recebe um tom (0 escuro → 3 claro) pela direção em que "olha", com a luz vindo de cima à esquerda.
// As cores ficam no CSS (--m0…--m3 de cada metal); aqui só formas e tons.

export type Ponto = readonly [number, number];
export type Tom = 0 | 1 | 2 | 3;
export interface Faceta {
  pontos: string;
  tom: Tom;
}

const LUZ = Math.atan2(-1, -1); // de cima à esquerda (no SVG, y cresce para baixo)

export function tomDe(angulo: number): Tom {
  const brilho = (Math.cos(angulo - LUZ) + 1) / 2;
  return Math.min(3, Math.floor(brilho * 4)) as Tom;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
export const texto = (pts: readonly Ponto[]) => pts.map(([x, y]) => `${r2(x)},${r2(y)}`).join(" ");

// Polígono regular (ou irregular, com um raio por vértice) em volta de (cx, cy). Começa no topo.
export function poligono(lados: number, raio: number | readonly number[], cx: number, cy: number, giro = 0): Ponto[] {
  return Array.from({ length: lados }, (_, i) => {
    const a = -Math.PI / 2 + giro + (i * 2 * Math.PI) / lados;
    const r = typeof raio === "number" ? raio : raio[i % raio.length];
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
  });
}

function anguloMedio(a: Ponto, b: Ponto, cx: number, cy: number) {
  return Math.atan2((a[1] + b[1]) / 2 - cy, (a[0] + b[0]) / 2 - cx);
}

// Anel de facetas entre dois contornos com o mesmo número de vértices.
// "fora": a faceta olha para fora (bisel externo); "dentro": olha para o centro (bisel interno).
export function anel(externo: readonly Ponto[], interno: readonly Ponto[], cx: number, cy: number, olha: "fora" | "dentro" = "fora"): Faceta[] {
  return externo.map((p, i) => {
    const q = externo[(i + 1) % externo.length];
    const a = anguloMedio(p, q, cx, cy) + (olha === "dentro" ? Math.PI : 0);
    return { pontos: texto([p, q, interno[(i + 1) % interno.length], interno[i]]), tom: tomDe(a) };
  });
}

// Coroa de brilhante: entre dois contornos defasados meia volta, triângulos alternados.
// Dá o "cintilar" das facetas de um diamante.
export function coroa(externo: readonly Ponto[], interno: readonly Ponto[], cx: number, cy: number): Faceta[] {
  const n = externo.length;
  const facetas: Faceta[] = [];
  for (let i = 0; i < n; i++) {
    const a = externo[i];
    const b = externo[(i + 1) % n];
    const c = interno[i];
    const d = interno[(i + 1) % n];
    facetas.push({ pontos: texto([a, b, c]), tom: tomDe(anguloMedio(a, b, cx, cy)) });
    facetas.push({ pontos: texto([b, d, c]), tom: tomDe(anguloMedio(c, d, cx, cy) + Math.PI) });
  }
  return facetas;
}

// Estrela de quatro pontas (o brilho da marca).
export function faisca(cx: number, cy: number, r: number): string {
  const f = r * 0.22;
  return texto([
    [cx, cy - r], [cx + f, cy - f], [cx + r, cy], [cx + f, cy + f],
    [cx, cy + r], [cx - f, cy + f], [cx - r, cy], [cx - f, cy - f],
  ]);
}

// Cor de cada tom, a partir da paleta do metal no CSS (--m0…--m3 ou um metal fixo).
export function corDoTom(tom: Tom, metal?: string): string {
  return metal ? `var(--${metal}-${tom})` : `var(--m${tom})`;
}
