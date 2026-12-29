import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { reduzirMovimento } from "./movimento-reduzido";

import { Roteiro } from "@/components/Roteiro";
import { resumoExemplo, roteiroExemplo } from "@/lib/exemplo";

describe("página do troféu", () => {
  beforeEach(() => {
    reduzirMovimento(true);
    localStorage.clear();
    history.replaceState(null, "", "/jogo/");
  });

  it("abre o guia completo, lembra os itens marcados e volta ao roteiro", async () => {
    render(<Roteiro jogoId="NPWR1" resumo={resumoExemplo} etapas={roteiroExemplo} saber={[{ titulo: "Perdíveis", texto: "Um.\n\nDois." }]} />);
    expect(screen.getByText("O que saber antes")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Abrir guia completo de Mão Firme" }));
    expect(location.hash).toMatch(/^#trofeu-\d+$/);
    const item = await screen.findByRole("checkbox", { name: /Runa da cachoeira/ });
    fireEvent.click(item);
    expect(item).toBeChecked();
    expect(Object.keys(localStorage).some((k) => k.startsWith("rp_itens_NPWR1_"))).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Voltar ao roteiro" }));
    expect(screen.getByRole("heading", { name: "Roteiro da platina" })).toBeInTheDocument();
    expect(location.hash).toBe("");
  });

  it("filtra por tipo de troféu", () => {
    const etapas = roteiroExemplo.map((e, i) => ({ ...e, trofeus: e.trofeus.map((t) => ({ ...t, categoria: i === 0 ? ("historia" as const) : ("colecionavel" as const) })) }));
    render(<Roteiro resumo={resumoExemplo} etapas={etapas} />);
    fireEvent.click(screen.getByRole("button", { name: "Colecionáveis", pressed: false }));
    expect(screen.queryByRole("button", { name: /História principal/ })).toBeNull();
  });
});
