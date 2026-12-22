import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { reduzirMovimento } from "./movimento-reduzido";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/buscar/",
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

vi.mock("@/lib/api", async (original) => {
  const real = await original<typeof import("@/lib/api")>();
  return { ...real, buscarNaLoja: vi.fn(real.buscarNaLoja) };
});

import Buscar from "@/app/buscar/page";
import { buscarNaLoja } from "@/lib/api";

function digitar(campo: HTMLElement, texto: string) {
  for (let i = 1; i <= texto.length; i++) fireEvent.change(campo, { target: { value: texto.slice(0, i) } });
}

describe("página Buscar", () => {
  beforeEach(() => {
    reduzirMovimento(true);
    vi.useFakeTimers();
    vi.mocked(buscarNaLoja).mockClear();
  });

  afterEach(() => vi.useRealTimers());

  it("com 1 letra não busca; digitando letra a letra, faz 1 pedido só depois de parar", async () => {
    render(<Buscar />);
    const campo = screen.getByLabelText("Nome do jogo");
    fireEvent.change(campo, { target: { value: "e" } });
    await act(async () => vi.advanceTimersByTime(2000));
    expect(buscarNaLoja).not.toHaveBeenCalled();

    digitar(campo, "elden");
    await act(async () => vi.advanceTimersByTime(350));
    expect(buscarNaLoja).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTime(650));
    expect(buscarNaLoja).toHaveBeenCalledTimes(1);
    expect(buscarNaLoja).toHaveBeenCalledWith("elden");
  });

  it("o campo não aceita mais de 60 caracteres", () => {
    render(<Buscar />);
    expect(screen.getByLabelText("Nome do jogo")).toHaveAttribute("maxLength", "60");
  });

  it("anuncia quantos jogos achou e marca os da biblioteca", async () => {
    render(<Buscar />);
    digitar(screen.getByLabelText("Nome do jogo"), "lam");
    await act(async () => vi.advanceTimersByTime(1000));
    expect(screen.getByRole("status")).toHaveTextContent("2 jogos encontrados");
    expect(screen.getAllByText("Na sua biblioteca")).toHaveLength(2);
    const link = screen.getByRole("link", { name: /Lâmina do Norte II/ });
    expect(link.getAttribute("href")).toMatch(/^\/jogo\/?\?titulo=PPSA99990$/);
  });

  it("sem resultado, diz que nada foi encontrado", async () => {
    render(<Buscar />);
    digitar(screen.getByLabelText("Nome do jogo"), "zzzz");
    await act(async () => vi.advanceTimersByTime(1000));
    expect(screen.getByRole("heading", { name: /Nada encontrado para “zzzz”/ })).toBeInTheDocument();
    expect(screen.queryByText(/R\$/)).toBeNull();
  });
});
