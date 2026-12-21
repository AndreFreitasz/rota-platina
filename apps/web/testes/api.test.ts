import { describe, expect, it } from "vitest";

import { buscarJogos, buscarProximoPasso, usandoExemplo } from "@/lib/api";

describe("api sem servidor configurado", () => {
  it("usa os dados de exemplo", async () => {
    expect(usandoExemplo).toBe(true);
    const jogos = await buscarJogos("AndreTeste");
    expect(jogos[0].nome).toBe("Lâmina do Norte");
  });

  it("avança o próximo passo de exemplo", async () => {
    const a = await buscarProximoPasso({ onlineId: "AndreTeste", jogoId: "NPWR99999_00", indiceExemplo: 0 });
    const b = await buscarProximoPasso({ onlineId: "AndreTeste", jogoId: "NPWR99999_00", indiceExemplo: 1 });
    expect(a.titulo).not.toBe(b.titulo);
  });
});
