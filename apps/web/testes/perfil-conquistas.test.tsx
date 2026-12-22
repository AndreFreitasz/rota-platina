import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { reduzirMovimento } from "./movimento-reduzido";

import { Conquistas } from "@/components/Conquistas";
import { Medalha } from "@/components/Medalha";
import { AvatarComMoldura } from "@/components/Moldura";
import { NivelPSN } from "@/components/NivelPSN";
import { TrofeuDoJogo } from "@/components/TrofeuDoJogo";
import {
  MOLDURAS,
  alternarVitrine,
  juntarHoras,
  marcosDaEstante,
  metalDoTier,
  molduraDoPerfil,
  montarMedalhas,
  montarPerfil,
  montarVitrine,
  nomeDoTier,
} from "@/lib/perfil";
import { jogosExemplo } from "@/lib/exemplo";
import type { MetaJogo, Moldura, Platina } from "@/lib/tipos";

const meta = (cor: string): MetaJogo => ({ nome: "x", tema: "narrativa", cor_base: "#0c2a2a", cor_destaque: cor, generos: [] });
const platina = (id: string, data: string): Platina => ({ jogo_id: id, nome: `Jogo ${id}`, data, trofeus: 40, meta: meta("#6fe0c8") });

describe("medalhas (lib/perfil)", () => {
  it("três famílias, com os degraus da rota até o diamante", () => {
    const m = montarMedalhas({ platinas: 13, trofeus: 812, horas: 640 });
    expect(m.platinas?.map((x) => [x.marco, x.metal])).toEqual([[1, "bronze"], [10, "prata"], [25, "ouro"], [50, "platina"], [100, "diamante"]]);
    expect(m.trofeus?.map((x) => [x.marco, x.metal])).toEqual([[100, "bronze"], [500, "prata"], [1000, "ouro"], [2500, "platina"]]);
    expect(m.horas?.map((x) => [x.marco, x.metal])).toEqual([[100, "bronze"], [500, "prata"], [1000, "ouro"]]);
  });

  it("desbloqueadas dizem 'Conquistada'; bloqueadas mostram o progresso (13 de 25)", () => {
    const [primeira, dez, vinteCinco] = montarMedalhas({ platinas: 13, trofeus: 0, horas: null }).platinas ?? [];
    expect(primeira).toMatchObject({ titulo: "Primeira platina", feita: true, detalhe: "Conquistada", progresso: 1 });
    expect(dez).toMatchObject({ titulo: "10 platinas", feita: true });
    expect(vinteCinco).toMatchObject({ titulo: "25 platinas", feita: false, detalhe: "13 de 25" });
    expect(vinteCinco.progresso).toBeCloseTo(0.52);
  });

  it("números em português (1.000) e horas com 'h'", () => {
    const m = montarMedalhas({ platinas: 0, trofeus: 1234, horas: 312.7 });
    expect(m.trofeus?.[3]).toMatchObject({ titulo: "2.500 troféus", marcoCurto: "2.500", detalhe: "1.234 de 2.500" });
    expect(m.horas?.[1]).toMatchObject({ titulo: "500 horas", detalhe: "312 de 500 h" });
  });

  it("sem horas da PSN (só PS4), a família de horas não aparece", () => {
    expect(montarMedalhas({ platinas: 1, trofeus: 10, horas: null }).horas).toBeUndefined();
    expect(montarMedalhas({ platinas: 1, trofeus: 10, horas: 0 }).horas).toBeUndefined();
  });

  it("valores negativos não viram progresso negativo", () => {
    const m = montarMedalhas({ platinas: -3, trofeus: -1, horas: 5 });
    expect(m.platinas?.every((x) => x.progresso >= 0 && !x.feita)).toBe(true);
  });
});

describe("moldura do perfil", () => {
  const molduras: Moldura[] = MOLDURAS.map((id, i) => ({ id, nome: id, requisito: "x", desbloqueada: i <= 2 }));

  it("usa a escolhida quando ela está liberada", () => {
    expect(molduraDoPerfil("bronze", molduras)).toBe("bronze");
  });

  it("escolha bloqueada ou desconhecida cai na melhor liberada", () => {
    expect(molduraDoPerfil("lenda", molduras)).toBe("prata");
    expect(molduraDoPerfil("<script>", molduras)).toBe("prata");
    expect(molduraDoPerfil(null, molduras)).toBe("prata");
  });

  it("sem dados do resumo, confia na escolha (a API já validou) ou usa a pedra bruta", () => {
    expect(molduraDoPerfil("ouro")).toBe("ouro");
    expect(molduraDoPerfil(undefined)).toBe("pedra");
    expect(molduraDoPerfil("qualquer")).toBe("pedra");
  });
});

describe("vitrine e estante", () => {
  const lista = [platina("a", "2026-01-01"), platina("b", "2026-05-01"), platina("c", "2026-03-01"), platina("d", "2026-09-01")];

  it("mostra as escolhidas na ordem escolhida e ignora ids que não são platinas da conta", () => {
    const v = montarVitrine(["c", "zz", "a"], lista);
    expect(v.automatica).toBe(false);
    expect(v.itens.map((p) => p.jogo_id)).toEqual(["c", "a"]);
  });

  it("sem escolha, as 3 mais recentes (e avisa que é automática)", () => {
    const v = montarVitrine([], lista);
    expect(v.automatica).toBe(true);
    expect(v.itens.map((p) => p.jogo_id)).toEqual(["d", "b", "c"]);
  });

  it("alternar: liga, desliga, não repete e não passa de 3", () => {
    expect(alternarVitrine([], "a")).toEqual(["a"]);
    expect(alternarVitrine(["a", "b"], "a")).toEqual(["b"]);
    expect(alternarVitrine(["a", "b", "c"], "d")).toEqual(["a", "b", "c"]);
  });

  it("a 1ª platina (pela data) ganha a fita do marco", () => {
    const marcos = marcosDaEstante(lista);
    expect(marcos.get("a")).toBe(1);
    expect(marcos.size).toBe(1);
  });
});

describe("dados do perfil", () => {
  it("conta platinas, troféus, jogos 100% e média de conclusão", () => {
    const p = montarPerfil(jogosExemplo);
    expect(p.platinas).toBe(3);
    expect(p.jogos).toBe(5);
    expect(p.jogosCompletos).toBe(3);
    expect(p.mediaConclusao).toBe(Math.round((71 + 100 + 10 + 100 + 100) / 5));
    expect(p.horasPorJogo[0]).toMatchObject({ nome: "Lâmina do Norte II", horas: 61, platinado: true, cor: "#ff9b8a" });
  });

  it("o ranking da API ganha a cor do jogo da biblioteca", () => {
    const linhas = juntarHoras([{ jogo_id: "NPWR99997_00", nome: "Cidade Submersa", horas: 41.4, platinado: true, progresso: 100 }], jogosExemplo);
    expect(linhas?.[0]).toMatchObject({ horas: 41, cor: "#6fe0c8" });
    expect(juntarHoras([], jogosExemplo)).toBeNull();
  });

  it("faixas da PSN: 1–3 bronze, 4–6 prata, 7–9 ouro, 10 platina", () => {
    expect([1, 3, 4, 6, 7, 9, 10].map(metalDoTier)).toEqual(["bronze", "bronze", "prata", "prata", "ouro", "ouro", "platina"]);
    expect(nomeDoTier(4)).toBe("Prata I");
    expect(nomeDoTier(9)).toBe("Ouro III");
    expect(nomeDoTier(10)).toBe("Platina");
    expect(nomeDoTier(0)).toBe("Bronze I");
    expect(nomeDoTier(Number.NaN)).toBe("Bronze I");
  });
});

describe("molduras desenhadas", () => {
  it("cada moldura tem um desenho próprio (não é só outra cor)", () => {
    const desenhos = new Set<string>();
    for (const id of MOLDURAS) {
      const { container, unmount } = render(<AvatarComMoldura moldura={id} nome="Ana Souza" />);
      const raiz = container.querySelector(".avatar-moldura");
      expect(raiz).toHaveAttribute("data-moldura", id);
      expect(raiz).toHaveAttribute("aria-hidden", "true");
      // A forma: quantos polígonos e círculos de cada camada (sem as cores).
      const forma = [...container.querySelectorAll("svg")].map((s) => `${s.querySelectorAll("polygon").length}/${s.querySelectorAll("circle").length}/${s.querySelectorAll("svg").length}`).join("|");
      desenhos.add(forma);
      unmount();
    }
    expect(desenhos.size).toBe(MOLDURAS.length);
  });

  it("sem foto, as iniciais; foto da PSN vem sem referrer; endereço http é recusado", () => {
    const { container, rerender } = render(<AvatarComMoldura moldura="ouro" nome="Ana Souza" />);
    expect(container).toHaveTextContent("AS");
    rerender(<AvatarComMoldura moldura="ouro" nome="Ana Souza" foto="https://image.api.playstation.com/avatar/a.png" />);
    expect(container.querySelector("img")).toHaveAttribute("referrerpolicy", "no-referrer");
    rerender(<AvatarComMoldura moldura="ouro" nome="Ana Souza" foto="http://exemplo.com/a.png" />);
    expect(container.querySelector("img")).toBeNull();
  });
});

describe("medalhas desenhadas", () => {
  beforeEach(() => reduzirMovimento(true));

  it("uma silhueta por família e o metal no data-metal", () => {
    const m = montarMedalhas({ platinas: 30, trofeus: 600, horas: 120 });
    const formas = (["platinas", "trofeus", "horas"] as const).map((f) => {
      const { container, unmount } = render(<Medalha medalha={m[f]![0]} />);
      const svg = container.querySelector("svg.medalha")!;
      expect(svg).toHaveAttribute("data-familia", f);
      expect(svg).toHaveAttribute("data-metal", "bronze");
      expect(svg).toHaveAttribute("aria-hidden", "true");
      // A forma: a sequência de elementos do desenho (sem ids, cores nem números).
      const forma = [...svg.querySelectorAll("*")].map((el) => el.tagName).join(",");
      unmount();
      return forma;
    });
    expect(new Set(formas).size).toBe(3);
  });

  it("bloqueada vira silhueta e não brilha; desbloqueada brilha uma vez", () => {
    const [feita, , bloqueada] = montarMedalhas({ platinas: 12, trofeus: 0, horas: null }).platinas!;
    const a = render(<Medalha medalha={feita} />);
    expect(a.container.querySelector(".medalha--bloqueada")).toBeNull();
    expect(a.container.querySelector(".medalha__reflexo")).not.toBeNull();
    a.unmount();
    const b = render(<Medalha medalha={bloqueada} />);
    expect(b.container.querySelector(".medalha--bloqueada")).not.toBeNull();
    expect(b.container.querySelector(".medalha__reflexo")).toBeNull();
  });

  it("Conquistas: título e progresso em texto, barra só nas bloqueadas", () => {
    render(<Conquistas medalhas={montarMedalhas({ platinas: 13, trofeus: 197, horas: 200 })} />);
    const platinas = screen.getByRole("region", { name: /Platinas/ });
    // 13 platinas: a primeira e a de 10 já vieram.
    expect(within(platinas).getByText("2 de 5")).toBeInTheDocument();
    expect(within(platinas).getByText("13 de 25")).toBeInTheDocument();
    const itens = within(platinas).getAllByRole("listitem");
    expect(itens).toHaveLength(5);
    expect(itens.filter((li) => li.querySelector(".barra"))).toHaveLength(3);
    expect(screen.getByRole("region", { name: /Horas jogadas/ })).toBeInTheDocument();
  });

  it("sem movimento reduzido, só as desbloqueadas entram animadas; bloqueadas ficam paradas", () => {
    reduzirMovimento(false);
    const { container } = render(<Conquistas medalhas={montarMedalhas({ platinas: 13, trofeus: 0, horas: null })} />);
    const [feita, , bloqueada] = [...container.querySelectorAll<HTMLElement>(".medalha-item__arte")];
    expect(Number(feita.style.opacity)).toBeLessThan(0.1);
    expect(feita.style.transform).toMatch(/scale\(0\.6\)/);
    expect(bloqueada.style.opacity === "" || bloqueada.style.opacity === "1").toBe(true);
    expect(bloqueada.style.transform).toBe("none");
  });

  it("Conquistas com movimento reduzido: nada nasce escondido", () => {
    const { container } = render(<Conquistas medalhas={montarMedalhas({ platinas: 13, trofeus: 197, horas: 200 })} />);
    for (const arte of container.querySelectorAll<HTMLElement>(".medalha-item__arte")) {
      expect(arte.style.opacity === "" || arte.style.opacity === "1").toBe(true);
      expect(arte.style.transform).not.toMatch(/scale\(0\.6\)/);
    }
  });
});

describe("troféu personalizado e nível PSN", () => {
  beforeEach(() => reduzirMovimento(true));

  it("troféu do jogo usa as cores do tema e a capa sem referrer; sem capa, a inicial", () => {
    const { container, rerender } = render(<TrofeuDoJogo nome="Cidade Submersa" meta={{ ...meta("#6fe0c8"), capa: "https://image.api.playstation.com/vulcan/c.png" }} />);
    const raiz = container.querySelector<HTMLElement>(".trofeu-jogo")!;
    expect(raiz.style.getPropertyValue("--tema-destaque")).toBe("#6fe0c8");
    expect(container.querySelector("img")).toHaveAttribute("referrerpolicy", "no-referrer");
    rerender(<TrofeuDoJogo nome="Cidade Submersa" meta={meta("#6fe0c8")} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container).toHaveTextContent("C");
  });

  it("Nível PSN: número, faixa da cor e contagem por tipo", () => {
    render(<NivelPSN psn={{ nivel: 312, progresso: 46, tier: 4, trofeus: { bronze: 610, prata: 160, ouro: 42, platina: 3 } }} />);
    expect(screen.getByRole("img", { name: "Nível 312 na PSN, 46% até o nível 313" })).toBeInTheDocument();
    expect(screen.getByText("Prata I")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Faixa 4 de 10" }).querySelector(".psn__degrau--atual")).toHaveAttribute("data-metal", "prata");
    expect(screen.getByRole("list", { name: "815 troféus na PSN" })).toHaveTextContent("610bronzes");
  });

  it("Nível PSN no 999: diz que é o máximo, nunca 'nível 1000'", () => {
    render(<NivelPSN psn={{ nivel: 999, progresso: 100, tier: 10, trofeus: { bronze: 1, prata: 1, ouro: 1, platina: 1 } }} />);
    expect(screen.getByText("Nível máximo")).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/1000/);
    expect(screen.getByText("Platina")).toBeInTheDocument();
  });
});
