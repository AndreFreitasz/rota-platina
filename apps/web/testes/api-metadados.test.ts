import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  buscarJogoPeloTitulo,
  buscarNaLoja,
  buscarPlatinas,
  buscarResumo,
  lembrarPasso,
  marcarPassoFeito,
  passosFeitos,
  usandoExemplo,
} from "@/lib/api";
import { jogosExemplo } from "@/lib/exemplo";

const JOGO = "NPWR99999_00";
const passo = { titulo: "Pegue os 3 colecionáveis", detalhe: "Atrás da cachoeira.", pontos_de_atencao: [] };

describe("passos feitos (modo demonstração)", () => {
  beforeEach(() => localStorage.clear());

  it("começa sem passos feitos", () => {
    expect(usandoExemplo).toBe(true);
    expect(passosFeitos(JOGO)).toEqual([]);
  });

  it("guarda os passos na ordem e só os 8 mais recentes", () => {
    for (let i = 1; i <= 10; i++) marcarPassoFeito(JOGO, `Passo ${i}`);
    expect(passosFeitos(JOGO)).toEqual(["Passo 3", "Passo 4", "Passo 5", "Passo 6", "Passo 7", "Passo 8", "Passo 9", "Passo 10"]);
  });

  it("cada jogo tem a sua lista", () => {
    marcarPassoFeito(JOGO, "Passo A");
    expect(passosFeitos("NPWR99998_00")).toEqual([]);
  });

  it("corta títulos longos em 120 caracteres (o limite da API)", () => {
    marcarPassoFeito(JOGO, "x".repeat(300));
    expect(passosFeitos(JOGO)[0]).toHaveLength(120);
  });

  it("marcar como feito apaga o passo guardado (o próximo vem novo da IA)", () => {
    lembrarPasso(JOGO, passo);
    expect(localStorage.getItem(`rp_passo2_${JOGO}`)).not.toBeNull();
    marcarPassoFeito(JOGO, passo.titulo);
    expect(localStorage.getItem(`rp_passo2_${JOGO}`)).toBeNull();
  });

  it("lista corrompida no aparelho não quebra", () => {
    localStorage.setItem(`rp_feitos_${JOGO}`, "{quebrado");
    expect(passosFeitos(JOGO)).toEqual([]);
    localStorage.setItem(`rp_feitos_${JOGO}`, JSON.stringify(["ok", 3, null, "também"]));
    expect(passosFeitos(JOGO)).toEqual(["ok", "também"]);
  });
});

describe("busca na loja (modo demonstração)", () => {
  it("menos de 2 letras devolve lista vazia", async () => {
    expect(await buscarNaLoja("")).toEqual([]);
    expect(await buscarNaLoja("l")).toEqual([]);
    expect(await buscarNaLoja("  l  ")).toEqual([]);
  });

  it("acha os jogos de exemplo pelo nome e marca os da biblioteca", async () => {
    const nomes = (await buscarNaLoja("lâmina")).map((r) => r.nome);
    expect(nomes).toEqual(["Lâmina do Norte", "Lâmina do Norte II"]);
    const cidade = await buscarNaLoja("CIDADE");
    expect(cidade).toEqual([expect.objectContaining({ nome: "Cidade Submersa", na_biblioteca: true })]);
  });

  // "lam" é o que o jogador digita no celular (sem acento). O PRD pede busca que ignora acentos.
  it("ignora acentos: 'lam' acha Lâmina e 'mare' acha Maré Alta", async () => {
    expect((await buscarNaLoja("lam")).map((r) => r.nome)).toEqual(["Lâmina do Norte", "Lâmina do Norte II"]);
    expect((await buscarNaLoja("mare")).map((r) => r.nome)).toEqual(["Maré Alta"]);
  });
});

describe("jogo pelo ID da loja (modo demonstração)", () => {
  it.each(["", "ppsa99999", "PPSA9999", "PPSA999999", "PPSA99999_00", "NPWR99999_00", "../eu", "PPSA99999 "])(
    "recusa o ID inválido %j",
    async (ruim) => {
      await expect(buscarJogoPeloTitulo(ruim)).rejects.toMatchObject({ message: "Jogo inválido.", status: 422 });
    },
  );

  it("abre um jogo da biblioteca com troféus", async () => {
    const detalhe = await buscarJogoPeloTitulo("PPSA99999");
    expect(detalhe.na_biblioteca).toBe(true);
    expect(detalhe.jogo.nome).toBe("Lâmina do Norte");
    expect(detalhe.trofeus.length).toBeGreaterThan(0);
  });

  // Tocar num resultado da busca tem de abrir aquele jogo, não sempre a Lâmina do Norte.
  // (O nome da lista de troféus pode ter um complemento, como "Edição Completa".)
  it("cada resultado da busca abre o próprio jogo, com o mesmo selo de biblioteca", async () => {
    const resultados = [...(await buscarNaLoja("lâmina")), ...(await buscarNaLoja("cidade")), ...(await buscarNaLoja("alta"))];
    expect(resultados).toHaveLength(4);
    for (const r of resultados) {
      const detalhe = await buscarJogoPeloTitulo(r.titulo_id);
      expect(detalhe.jogo.nome.startsWith(r.nome), `${r.titulo_id}: ${detalhe.jogo.nome}`).toBe(true);
      if (r.nome === "Lâmina do Norte") expect(detalhe.jogo.nome).toBe("Lâmina do Norte");
      expect(detalhe.na_biblioteca, r.titulo_id).toBe(r.na_biblioteca);
    }
  });
});

describe("resumo e platinas (modo demonstração)", () => {
  it("o resumo traz nível, faixa, XP coerente e Quase lá", async () => {
    const r = await buscarResumo();
    expect(r.nivel).toBeGreaterThanOrEqual(1);
    expect(r.faixa).toBe("Pedra bruta");
    expect(r.xp_nivel).toBeLessThanOrEqual(r.xp);
    expect(r.xp).toBeLessThan(r.xp_proximo);
    expect(r.quase_la.length).toBeGreaterThan(0);
    for (const q of r.quase_la) {
      expect(jogosExemplo.some((j) => j.id === q.jogo_id), q.jogo_id).toBe(true);
      expect(q.faltam).toBeGreaterThan(0);
    }
  });

  it("devolve platinas de exemplo, completas e com tema", async () => {
    const { platinas, completo } = await buscarPlatinas();
    expect(completo).toBe(true);
    expect(platinas.length).toBeGreaterThan(0);
    for (const p of platinas) {
      expect(p.meta.tema).toBeTruthy();
      expect(p.meta.cor_base).toMatch(/^#[0-9a-f]{6}$/i);
      expect(p.trofeus).toBeGreaterThan(0);
    }
  });

  // A API de demonstração tem a Cidade Submersa platinada; a celebração de exemplo usa esse id.
  it("a Cidade Submersa (NPWR99997_00) está entre as platinas de exemplo", async () => {
    const { platinas } = await buscarPlatinas();
    expect(platinas.map((p) => p.jogo_id)).toContain("NPWR99997_00");
  });
});

// Com servidor configurado, entradas inválidas não podem nem sair para a rede.
describe("com servidor configurado (fetch simulado)", () => {
  const fetchFalso = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    fetchFalso.mockReset();
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.exemplo.invalid/");
    vi.stubGlobal("fetch", fetchFalso);
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  const resposta = (corpo: unknown) => new Response(JSON.stringify(corpo), { status: 200, headers: { "Content-Type": "application/json" } });

  it("busca com menos de 2 letras não chama o servidor", async () => {
    const api = await import("@/lib/api");
    expect(api.usandoExemplo).toBe(false);
    expect(await api.buscarNaLoja(" e ")).toEqual([]);
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it("busca normal leva o termo aparado e codificado", async () => {
    fetchFalso.mockResolvedValue(resposta([]));
    const api = await import("@/lib/api");
    await api.buscarNaLoja("  elden ring&x ");
    expect(fetchFalso).toHaveBeenCalledTimes(1);
    expect(String(fetchFalso.mock.calls[0][0])).toBe("https://api.exemplo.invalid/jogos/buscar?q=elden%20ring%26x");
  });

  it("ID de jogo inválido não chama o servidor", async () => {
    const api = await import("@/lib/api");
    await expect(api.buscarJogoPeloTitulo("../eu/perfil")).rejects.toMatchObject({ status: 422 });
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it("os passos feitos vão junto no pedido do próximo passo, e marcar como feito apaga o passo guardado", async () => {
    const api = await import("@/lib/api");
    api.lembrarPasso(JOGO, passo);
    expect(api.passoGuardado(JOGO)?.titulo).toBe(passo.titulo);

    api.marcarPassoFeito(JOGO, passo.titulo);
    expect(api.passoGuardado(JOGO)).toBeNull();

    fetchFalso.mockResolvedValue(resposta({ ...passo, titulo: "Fale com o ferreiro" }));
    await api.buscarProximoPasso({ jogoId: JOGO });
    const corpo = JSON.parse(String((fetchFalso.mock.calls[0][1] as RequestInit).body));
    expect(corpo.feitos).toEqual([passo.titulo]);
    // O passo novo fica guardado: abrir o guia de novo não gasta a IA.
    expect(api.passoGuardado(JOGO)?.titulo).toBe("Fale com o ferreiro");
  });
});
