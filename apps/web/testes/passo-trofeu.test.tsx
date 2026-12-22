import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { EsperaPesquisa, ETAPAS_PASSO } from "@/components/EsperaPesquisa";

afterEach(cleanup);

describe("espera com etapas", () => {
  it("começa pela primeira frase", () => {
    render(<EsperaPesquisa titulo="Montando" etapas={ETAPAS_PASSO} intervalo={4} desde={Date.now()} />);
    expect(screen.getByText(ETAPAS_PASSO[0])).toBeTruthy();
  });

  it("depois de muito tempo fica na última frase, sem voltar ao começo", () => {
    render(<EsperaPesquisa titulo="Montando" etapas={ETAPAS_PASSO} intervalo={4} desde={Date.now() - 120_000} />);
    expect(screen.getByText(ETAPAS_PASSO[ETAPAS_PASSO.length - 1])).toBeTruthy();
    expect(screen.queryByText(ETAPAS_PASSO[0])).toBeNull();
  });

  it("o leitor de tela ouve o título fixo, não cada frase", () => {
    render(<EsperaPesquisa titulo="Montando" etapas={ETAPAS_PASSO} desde={Date.now()} />);
    expect(screen.getByRole("status").textContent).toBe("Montando");
  });
});
