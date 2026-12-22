import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { reduzirMovimento } from "./movimento-reduzido";

// O roteiro de verdade leva minutos: aqui buscarRoteiro é controlado pelo teste.
const controle = vi.hoisted(() => ({ buscarRoteiro: vi.fn() }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("id=NPWR99999_00"),
  usePathname: () => "/jogo/",
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  buscarRoteiro: controle.buscarRoteiro,
}));

import PaginaJogo from "@/app/jogo/page";
import { ErroDaApi } from "@/lib/api";

describe("aba Roteiro: um pedido por vez e mensagens da API", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    reduzirMovimento(true);
    controle.buscarRoteiro.mockReset();
  });

  it("trocar de aba durante a montagem não dispara outro pedido", async () => {
    controle.buscarRoteiro.mockReturnValue(new Promise(() => {})); // nunca termina
    render(<PaginaJogo />);
    const roteiro = await screen.findByRole("tab", { name: "Roteiro" });
    const agora = screen.getByRole("tab", { name: "Agora" });
    fireEvent.click(roteiro);
    expect(await screen.findByText(/montando o roteiro até a platina/)).toBeInTheDocument();
    fireEvent.click(agora);
    fireEvent.click(roteiro);
    fireEvent.click(agora);
    fireEvent.click(roteiro);
    expect(controle.buscarRoteiro).toHaveBeenCalledTimes(1);
  });

  it("409: mostra que já está sendo montado e deixa tentar de novo", async () => {
    controle.buscarRoteiro.mockRejectedValueOnce(new ErroDaApi("O roteiro deste jogo já está sendo montado. Volte em alguns minutos.", 409));
    render(<PaginaJogo />);
    const aba = await screen.findByRole("tab", { name: "Roteiro" });
    await act(async () => {
      fireEvent.click(aba);
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("O roteiro deste jogo já está sendo montado");
    controle.buscarRoteiro.mockReturnValue(new Promise(() => {}));
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(controle.buscarRoteiro).toHaveBeenCalledTimes(2);
  });

  it("429: mostra o limite do dia sem botão de tentar de novo", async () => {
    controle.buscarRoteiro.mockRejectedValueOnce(new ErroDaApi("Você já montou 5 roteiros novos hoje. Amanhã tem mais.", 429));
    render(<PaginaJogo />);
    const aba = await screen.findByRole("tab", { name: "Roteiro" });
    await act(async () => {
      fireEvent.click(aba);
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("Você já montou 5 roteiros novos hoje");
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull();
  });
});
