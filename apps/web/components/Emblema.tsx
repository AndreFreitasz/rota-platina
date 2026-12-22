import type { Nivel } from "@/lib/tipos";

// "Da pedra bruta ao diamante": cada nível é uma pedra num estágio da lapidação.
// Formas diferentes por nível, para não depender só da cor.
const rotulos: Record<Nivel, string> = {
  bronze: "Troféu de bronze",
  prata: "Troféu de prata",
  ouro: "Troféu de ouro",
  platina: "Troféu de platina",
};

const facetas: Record<Nivel, [string, string][]> = {
  bronze: [
    ["12,9 30,6 21,21", "#F0B58E"], ["30,6 41,17 21,21", "#D48A5F"], ["41,17 38,35 21,21", "#B06A40"],
    ["38,35 22,43 21,21", "#8A4E2C"], ["22,43 8,32 21,21", "#9C5A36"], ["8,32 6,18 21,21", "#C27A4E"],
    ["6,18 12,9 21,21", "#E3A077"], ["14,11 22,9 18,16", "#FAD3B8"],
  ],
  prata: [
    ["24,5 41,14.5 34,19 24,13", "#F7F9FB"], ["41,14.5 41,33.5 34,29 34,19", "#C4CBD5"],
    ["41,33.5 24,43 24,35 34,29", "#9AA3AF"], ["24,43 7,33.5 14,29 24,35", "#7E8794"],
    ["7,33.5 7,14.5 14,19 14,29", "#B4BCC7"], ["7,14.5 24,5 24,13 14,19", "#E6EAEF"],
    ["24,13 34,19 34,29 24,35 14,29 14,19", "#D3D9E0"], ["24,13 34,19 24,24 14,19", "#EEF1F5"],
  ],
  ouro: [
    ["16,6 32,6 29,13 19,13", "#FFE7A3"], ["32,6 42,16 35,19 29,13", "#FFD36B"],
    ["42,16 42,32 35,29 35,19", "#E8AE34"], ["42,32 32,42 29,35 35,29", "#C98E1E"],
    ["32,42 16,42 19,35 29,35", "#A9741A"], ["16,42 6,32 13,29 19,35", "#C98E1E"],
    ["6,32 6,16 13,19 13,29", "#F0BF4C"], ["6,16 16,6 19,13 13,19", "#FFF0C4"],
    ["19,13 29,13 35,19 35,29 29,35 19,35 13,29 13,19", "#F5C84F"],
    ["24,17 25.6,22.4 31,24 25.6,25.6 24,31 22.4,25.6 17,24 22.4,22.4", "#FFF3CC"],
  ],
  platina: [
    ["6,20 14,12 19,20", "#F2F8FF"], ["14,12 34,12 24,20", "#CFE5FF"], ["14,12 24,20 19,20", "#E1EEFF"],
    ["34,12 29,20 24,20", "#A9D0FF"], ["34,12 42,20 29,20", "#8EC2FF"], ["6,20 19,20 24,42", "#8EC2FF"],
    ["19,20 29,20 24,42", "#5E9BFF"], ["29,20 42,20 24,42", "#3F78E0"],
    ["40,2 41,6 45,7 41,8 40,12 39,8 35,7 39,6", "#FFFFFF"],
  ],
};

export function Emblema({
  nivel,
  tamanho = 24,
  brilho = false,
  decorativo = false,
}: {
  nivel: Nivel;
  tamanho?: number;
  brilho?: boolean;
  decorativo?: boolean;
}) {
  const svg = (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 48 48"
      role={decorativo ? undefined : "img"}
      aria-label={decorativo ? undefined : rotulos[nivel]}
      aria-hidden={decorativo || undefined}
      className={brilho ? "emblema emblema--brilho" : "emblema"}
      data-nivel={nivel}
    >
      {facetas[nivel].map(([pontos, cor], i) => (
        <polygon key={i} points={pontos} fill={cor} opacity={nivel === "bronze" && i === 7 ? 0.7 : 1} />
      ))}
    </svg>
  );
  // O brilho pulsa pela opacidade de uma camada que já tem o halo (nada de filtro animado).
  return brilho ? <span className="emblema-brilho">{svg}</span> : svg;
}
