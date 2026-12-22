import { beforeEach, describe, expect, it } from "vitest";

import { buscarEu, buscarJogos, buscarProximoPasso, cadastrar, conectarPsn, entrar, excluirConta, sair, usandoExemplo } from "@/lib/api";

describe("api sem servidor (modo demonstração)", () => {
  beforeEach(() => localStorage.clear());

  it("usa os dados de exemplo", async () => {
    expect(usandoExemplo).toBe(true);
    const jogos = await buscarJogos();
    expect(jogos[0].nome).toBe("Lâmina do Norte");
  });

  it("avança o próximo passo de exemplo", async () => {
    const a = await buscarProximoPasso({ jogoId: "NPWR99999_00", indiceExemplo: 0 });
    const b = await buscarProximoPasso({ jogoId: "NPWR99999_00", indiceExemplo: 1 });
    expect(a.titulo).not.toBe(b.titulo);
  });

  it("sem sessão, ninguém está logado", async () => {
    expect(await buscarEu()).toBeNull();
  });

  it("cadastro, PSN, sair e entrar de novo", async () => {
    const novo = await cadastrar({ nome: " Ana Souza ", email: "Ana@Exemplo.com", senha: "12345678" });
    expect(novo).toMatchObject({ nome: "Ana Souza", email: "ana@exemplo.com", psn_online_id: null });
    expect(await buscarEu()).toMatchObject({ email: "ana@exemplo.com" });

    await expect(conectarPsn("1invalida")).rejects.toThrow("começa com letra");
    expect((await conectarPsn("AnaJoga")).psn_online_id).toBe("AnaJoga");

    await sair();
    expect(await buscarEu()).toBeNull();

    await expect(entrar({ email: "ana@exemplo.com", senha: "errada" })).rejects.toThrow("E-mail ou senha incorretos.");
    const deVolta = await entrar({ email: "ana@exemplo.com", senha: "12345678" });
    expect(deVolta.psn_online_id).toBe("AnaJoga");
  });

  it("excluir a conta pede a senha certa", async () => {
    await cadastrar({ nome: "Bia", email: "bia@exemplo.com", senha: "12345678" });
    await expect(excluirConta("errada")).rejects.toThrow("Senha incorreta.");
    await excluirConta("12345678");
    expect(await buscarEu()).toBeNull();
  });
});
