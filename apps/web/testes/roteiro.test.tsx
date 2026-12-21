import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Roteiro } from "@/components/Roteiro";
import { resumoExemplo, roteiroExemplo } from "@/lib/exemplo";

describe("Roteiro da platina", () => {
  it("abre a primeira etapa com os troféus dela", () => {
    render(<Roteiro resumo={resumoExemplo} etapas={roteiroExemplo} />);
    expect(screen.getByRole("button", { name: /História principal/ })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Mão Firme")).toBeInTheDocument();
    expect(screen.getAllByText("Perdível")).toHaveLength(2);
  });

  it("troca de etapa ao clicar", () => {
    render(<Roteiro resumo={resumoExemplo} etapas={roteiroExemplo} />);
    fireEvent.click(screen.getByRole("button", { name: /Colecionáveis/ }));
    expect(screen.getByRole("button", { name: /Colecionáveis/ })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Colecionador do Gelo")).toBeInTheDocument();
  });

  it("mostra o resumo com os perdíveis", () => {
    render(<Roteiro resumo={resumoExemplo} etapas={roteiroExemplo} />);
    expect(screen.getByText("Perdíveis").nextSibling).toHaveTextContent("2");
  });
});
