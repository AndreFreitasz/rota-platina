"use client";

import { motion, useReducedMotion } from "motion/react";
import { useId, useState } from "react";

import { curva, duracao, molaPlatina, sequenciaMoldura } from "@/lib/movimento";
import { type IdMoldura, NOME_MOLDURA } from "@/lib/perfil";
import { imagemPSN } from "@/lib/temas";

import { Emblema } from "./Emblema";
import { type Faceta, anel, corDoTom, coroa, faisca, poligono, texto } from "./facetas";

// Molduras da foto do perfil: a rota da pedra bruta ao diamante, uma pedra por estágio.
// Desenho em 120×120: a foto é um círculo de raio 40 no centro; a moldura ocupa do raio 40 ao 60.
// Duas camadas: o engaste atrás da foto e os enfeites (gemas, brilhos) na frente.
const C = 60;

function Facetas({ facetas, metal }: { facetas: Faceta[]; metal?: string }) {
  return (
    <>
      {facetas.map((f, i) => (
        <polygon key={i} points={f.pontos} style={{ fill: corDoTom(f.tom, metal) }} />
      ))}
    </>
  );
}

// Uma gema da marca (Emblema) posicionada pelo centro.
function Gema({ nivel, x, y, tamanho }: { nivel: "bronze" | "prata" | "ouro" | "platina"; x: number; y: number; tamanho: number }) {
  return (
    <g transform={`translate(${x - tamanho / 2} ${y - tamanho / 2})`}>
      <Emblema nivel={nivel} tamanho={tamanho} decorativo />
    </g>
  );
}

// O diamante (acima da platina): o mesmo corte da platina, em gelo e branco.
export function GemaDiamante({ x, y, tamanho }: { x: number; y: number; tamanho: number }) {
  const facetas: [string, 0 | 1 | 2 | 3][] = [
    ["6,20 14,12 19,20", 3], ["14,12 34,12 24,20", 2], ["14,12 24,20 19,20", 3], ["34,12 29,20 24,20", 2],
    ["34,12 42,20 29,20", 1], ["6,20 19,20 24,42", 1], ["19,20 29,20 24,42", 0], ["29,20 42,20 24,42", 0],
  ];
  const k = tamanho / 48;
  return (
    <g transform={`translate(${x - tamanho / 2} ${y - tamanho / 2}) scale(${k})`}>
      {facetas.map(([p, t], i) => (
        <polygon key={i} points={p} style={{ fill: `var(--diamante-${t})` }} />
      ))}
      <polygon points={faisca(40, 7, 6)} style={{ fill: "var(--diamante-3)" }} />
    </g>
  );
}

function losango(cx: number, cy: number, comprido: number, largo: number, deitado = false) {
  const [a, b] = deitado ? [largo, comprido] : [comprido, largo];
  return {
    claro: texto([[cx, cy - a], [cx, cy + a], [cx - b, cy]]),
    escuro: texto([[cx, cy - a], [cx + b, cy], [cx, cy + a]]),
  };
}

// Engaste (atrás da foto) e enfeites (na frente) de cada moldura.
function desenho(id: IdMoldura, uid: string): { fundo: React.ReactNode; frente: React.ReactNode } {
  switch (id) {
    case "pedra": {
      // Pedra bruta: contorno irregular, lascas foscas, sem brilho.
      const externo = poligono(11, [57, 53, 58, 54.5, 56.5, 52.5, 57.5, 55, 53.5, 58, 54], C, C, 0.12);
      const interno = poligono(11, [41, 41.6, 40.8, 41.4, 41, 41.6, 40.8, 41.2, 41.5, 40.9, 41.3], C, C, 0.12);
      const graos = [[30, 22, 1.3], [92, 30, 1], [101, 70, 1.4], [76, 104, 1.1], [22, 84, 1.2], [16, 52, 0.9], [58, 12, 1]] as const;
      return {
        fundo: (
          <>
            <Facetas facetas={anel(externo, interno, C, C)} metal="pedra" />
            {graos.map(([x, y, r], i) => (
              <circle key={i} cx={x} cy={y} r={r} style={{ fill: "var(--pedra-3)", opacity: 0.55 }} />
            ))}
          </>
        ),
        frente: <circle cx={C} cy={C} r={40.6} fill="none" style={{ stroke: "var(--pedra-0)" }} strokeWidth={1.6} />,
      };
    }
    case "bronze": {
      // Bronze: aro batido em 16 facetas e quatro losangos (a pedra do bronze) como cravos.
      const giro = Math.PI / 16;
      const externo = poligono(16, 56, C, C, giro);
      const meio = poligono(16, 48.5, C, C, giro);
      const interno = poligono(16, 41, C, C, giro);
      const cravos = [losango(C, 8, 6.5, 4.4), losango(C, 112, 6.5, 4.4), losango(8, C, 6.5, 4.4, true), losango(112, C, 6.5, 4.4, true)];
      return {
        fundo: (
          <>
            <Facetas facetas={anel(externo, meio, C, C)} metal="bronze" />
            <Facetas facetas={anel(meio, interno, C, C, "dentro")} metal="bronze" />
          </>
        ),
        frente: (
          <>
            {cravos.map((l, i) => (
              <g key={i}>
                <polygon points={l.claro} style={{ fill: "var(--bronze-3)" }} />
                <polygon points={l.escuro} style={{ fill: "var(--bronze-1)" }} />
              </g>
            ))}
          </>
        ),
      };
    }
    case "prata": {
      // Lapidada: hexágono (a pedra da prata) com bisel duplo e arestas marcadas.
      const externo = poligono(6, 58, C, C);
      const meio = poligono(6, 49, C, C);
      const interno = poligono(6, 41.5, C, C);
      return {
        fundo: (
          <>
            <Facetas facetas={anel(externo, meio, C, C)} metal="prata" />
            <Facetas facetas={anel(meio, interno, C, C, "dentro")} metal="prata" />
            {externo.map((p, i) => (
              <polyline key={i} points={texto([p, meio[i], interno[i]])} fill="none" style={{ stroke: "var(--prata-3)" }} strokeWidth={0.6} opacity={0.6} />
            ))}
          </>
        ),
        frente: <polygon points={faisca(C + 33, C - 47, 5)} style={{ fill: "var(--prata-3)" }} />,
      };
    }
    case "ouro": {
      // Facetada: octógono (a pedra do ouro) com coroa de facetas em estrela e quatro brilhos.
      const giro = Math.PI / 8;
      const externo = poligono(8, 58, C, C, giro);
      const meio = poligono(8, 50, C, C, giro);
      const estrela = poligono(8, 41.5, C, C, giro * 2);
      const brilhos = [[C + 43, C - 43, 6], [C - 43, C - 43, 4.5], [C + 43, C + 43, 4], [C - 43, C + 43, 5]] as const;
      return {
        fundo: (
          <>
            <Facetas facetas={anel(externo, meio, C, C)} metal="ouro" />
            <Facetas facetas={coroa(meio, estrela, C, C)} metal="ouro" />
          </>
        ),
        frente: (
          <>
            {brilhos.map(([x, y, r], i) => (
              <polygon key={i} points={faisca(x, y, r)} style={{ fill: "var(--ouro-3)" }} />
            ))}
          </>
        ),
      };
    }
    case "platina": {
      // Platina: aro liso e polido, reflexo no alto e o diamante da platina cravado embaixo.
      return {
        fundo: (
          <>
            <defs>
              <linearGradient id={`${uid}-a`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" style={{ stopColor: "var(--platina-3)" }} />
                <stop offset="0.42" style={{ stopColor: "var(--platina-1)" }} />
                <stop offset="0.7" style={{ stopColor: "var(--platina-0)" }} />
                <stop offset="1" style={{ stopColor: "var(--platina-2)" }} />
              </linearGradient>
              <linearGradient id={`${uid}-b`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" style={{ stopColor: "var(--platina-0)" }} />
                <stop offset="0.55" style={{ stopColor: "var(--platina-2)" }} />
                <stop offset="1" style={{ stopColor: "var(--platina-3)" }} />
              </linearGradient>
            </defs>
            <circle cx={C} cy={C} r={57} fill={`url(#${uid}-a)`} />
            <circle cx={C} cy={C} r={49.5} fill={`url(#${uid}-b)`} />
            <circle cx={C} cy={C} r={42.5} style={{ fill: "var(--fundo)" }} />
          </>
        ),
        frente: (
          <>
            <path d="M 15.8 39.5 A 49 49 0 0 1 39.5 15.8" fill="none" style={{ stroke: "var(--texto)" }} strokeOpacity={0.75} strokeWidth={2.2} strokeLinecap="round" />
            <circle cx={C} cy={107} r={11.5} style={{ fill: "var(--fundo)", stroke: "var(--platina-2)" }} strokeWidth={1.2} />
            <Gema nivel="platina" x={C} y={107.5} tamanho={20} />
          </>
        ),
      };
    }
    case "diamante": {
      // Diamante: coroa de 24 pontas em gelo, facetas de brilhante e uma pedra grande no alto.
      const pontas = poligono(24, [59, 52.5], C, C);
      const base = poligono(24, 48.5, C, C);
      const interno = poligono(24, 41.5, C, C, Math.PI / 24);
      return {
        fundo: (
          <>
            <Facetas facetas={anel(pontas, base, C, C)} metal="diamante" />
            <Facetas facetas={coroa(base, interno, C, C)} metal="diamante" />
          </>
        ),
        frente: (
          <>
            <GemaDiamante x={C} y={11} tamanho={28} />
            <polygon points={faisca(17, 24, 5.5)} style={{ fill: "var(--diamante-3)" }} />
            <polygon points={faisca(104, 92, 4)} style={{ fill: "var(--diamante-3)" }} />
            <polygon points={faisca(108, 34, 3)} style={{ fill: "var(--diamante-2)" }} />
          </>
        ),
      };
    }
    case "lenda": {
      // Lenda: a rota inteira. O aro sobe do bronze (base) à platina (topo), com aura e as pedras de cada etapa.
      const metalDe = (angulo: number) => {
        const a = Math.abs(((((angulo + Math.PI / 2) * 180) / Math.PI + 540) % 360) - 180); // 0 = topo, 180 = base
        return a < 38 ? "platina" : a < 86 ? "ouro" : a < 136 ? "prata" : "bronze";
      };
      const n = 24;
      const externo = poligono(n, 54.5, C, C, Math.PI / n);
      const meio = poligono(n, 47.5, C, C, Math.PI / n);
      const interno = poligono(n, 41, C, C, Math.PI / n);
      const angulo = (i: number) => -Math.PI / 2 + ((i + 1) * 2 * Math.PI) / n; // meio da faceta i
      const fora = anel(externo, meio, C, C);
      const dentro = anel(meio, interno, C, C, "dentro");
      const raios = poligono(16, 60, C, C, Math.PI / 16).map((p, i) => {
        const a = -Math.PI / 2 + Math.PI / 16 + (i * 2 * Math.PI) / 16;
        const l = 0.12;
        const b1 = [C + 44 * Math.cos(a - l), C + 44 * Math.sin(a - l)] as const;
        const b2 = [C + 44 * Math.cos(a + l), C + 44 * Math.sin(a + l)] as const;
        return { pontos: texto([b1, p, b2]), metal: metalDe(a) };
      });
      return {
        fundo: (
          <>
            {raios.map((r, i) => (
              <polygon key={`r${i}`} points={r.pontos} style={{ fill: `var(--${r.metal}-2)` }} opacity={0.7} />
            ))}
            {fora.map((f, i) => (
              <polygon key={`f${i}`} points={f.pontos} style={{ fill: corDoTom(f.tom, metalDe(angulo(i))) }} />
            ))}
            {dentro.map((f, i) => (
              <polygon key={`d${i}`} points={f.pontos} style={{ fill: corDoTom(f.tom, metalDe(angulo(i))) }} />
            ))}
          </>
        ),
        frente: (
          <>
            <Gema nivel="bronze" x={C} y={110} tamanho={15} />
            <Gema nivel="prata" x={C - 50.5} y={C + 9} tamanho={13} />
            <Gema nivel="prata" x={C + 50.5} y={C + 9} tamanho={13} />
            <Gema nivel="ouro" x={C - 37} y={C - 37} tamanho={13} />
            <Gema nivel="ouro" x={C + 37} y={C - 37} tamanho={13} />
            <Gema nivel="platina" x={C} y={9} tamanho={26} />
          </>
        ),
      };
    }
  }
}

function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/);
  return ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
}

// Molduras que ganham o brilho que passa (uma vez, nunca em loop).
const COM_BRILHO: ReadonlySet<IdMoldura> = new Set<IdMoldura>(["platina", "diamante", "lenda"]);

// A foto (ou as iniciais) dentro da moldura. Sempre decorativa: o nome fica ao lado, em texto.
// Tamanho pela variável --tam (prop ou CSS da página).
// Movimento: quando a moldura muda (prévia do perfil) ou a opção vira a escolhida (editor, "escolhida"),
// o engaste e os enfeites assentam com a molaPlatina (escala 0.92 → 1); a foto fica parada.
// Nas mais altas, um brilho passa uma vez: ao abrir (fora do editor) e a cada troca.
export function AvatarComMoldura({
  moldura,
  foto,
  nome,
  tamanho,
  className,
  escolhida,
}: {
  moldura: IdMoldura;
  foto?: string | null;
  nome: string;
  tamanho?: number;
  className?: string;
  escolhida?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const reduzir = useReducedMotion();
  const [falhou, setFalhou] = useState<string | null>(null);
  const url = imagemPSN(foto, 320);
  const { fundo, frente } = desenho(moldura, uid);

  // Cada troca vale uma "vez": a camada nova monta de novo e assenta. A primeira (ao abrir) já nasce no lugar.
  const gatilho = escolhida === false ? null : moldura;
  const [visto, setVisto] = useState(gatilho);
  const [vez, setVez] = useState(0);
  if (gatilho !== visto) {
    setVisto(gatilho);
    if (gatilho !== null) setVez((v) => v + 1);
  }
  const assentar = vez > 0 && !reduzir;
  const brilha = !reduzir && COM_BRILHO.has(moldura) && (vez > 0 || escolhida === undefined);
  const camada = {
    initial: assentar ? { opacity: 0, scale: 0.92 } : (false as const),
    animate: { opacity: 1, scale: 1 },
    transition: { ...molaPlatina, opacity: { duration: duracao.micro, ease: curva.saida } },
  };

  return (
    <span
      className={className ? `avatar-moldura ${className}` : "avatar-moldura"}
      data-moldura={moldura}
      style={tamanho ? ({ "--tam": `${tamanho}px` } as React.CSSProperties) : undefined}
      aria-hidden="true"
    >
      <motion.span key={`engaste-${vez}`} className="avatar-moldura__camada" {...camada}>
        <svg className="avatar-moldura__engaste" viewBox="0 0 120 120" focusable="false">
          {fundo}
        </svg>
      </motion.span>
      <span className="avatar-moldura__foto">
        {url && falhou !== url ? (
          // eslint-disable-next-line @next/next/no-img-element -- export estático
          <img src={url} alt="" decoding="async" referrerPolicy="no-referrer" onError={() => setFalhou(url)} />
        ) : (
          <span className="avatar-moldura__iniciais">{iniciais(nome)}</span>
        )}
      </span>
      <motion.span key={`enfeites-${vez}`} className="avatar-moldura__camada" {...camada}>
        <svg className="avatar-moldura__enfeites" viewBox="0 0 120 120" focusable="false">
          {frente}
        </svg>
      </motion.span>
      {brilha && (
        // A faixa já tem o gradiente; só o transform e a opacidade mudam. Recortada no aro (CSS).
        <span key={`brilho-${vez}`} className="avatar-moldura__brilho">
          <motion.span
            className="avatar-moldura__reflexo"
            initial={{ x: "-100%", opacity: 0 }}
            animate={{ x: "100%", opacity: [0, 1, 0] }}
            transition={{
              delay: vez > 0 ? sequenciaMoldura.brilhoAoTrocar : sequenciaMoldura.brilhoAoAbrir,
              duration: duracao.platina,
              ease: curva.travessia,
            }}
          />
        </span>
      )}
    </span>
  );
}

export { NOME_MOLDURA };
