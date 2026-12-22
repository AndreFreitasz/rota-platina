import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { reduzirMovimento } from "./movimento-reduzido";

const estado = vi.hoisted(() => ({ busca: "" }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(estado.busca),
  usePathname: () => "/jogo/",
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

import PaginaJogo from "@/app/jogo/page";

function abrir(busca: string) {
  estado.busca = busca;
  return render(<PaginaJogo />);
}

describe("página do guia (/jogo/), modo demonstração", () => {
  beforeEach(() => {
    localStorage.clear();
    reduzirMovimento(true);
  });

  // Bug antigo: um id fora da biblioteca abria o primeiro jogo da lista no lugar.
  it("id fora da biblioteca mostra o aviso e não abre outro jogo", async () => {
    abrir("id=NPWR00000_00");
    expect(await screen.findByRole("heading", { name: "Esse jogo não está na sua biblioteca" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Buscar um jogo" }).getAttribute("href")).toMatch(/^\/buscar\/?$/);
    expect(screen.queryByText("Lâmina do Norte")).toBeNull();
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.queryByText("Próximo passo")).toBeNull();
  });

  it.each(["id=", "id=lixo<script>", "id=NPWR99999_00%00"])("id estranho (%s) também não abre outro jogo", async (busca) => {
    abrir(busca);
    // id vazio conta como "sem id" e abre o mais recente; os outros mostram o aviso.
    if (busca === "id=") {
      expect(await screen.findByRole("heading", { level: 1, name: "Lâmina do Norte" })).toBeInTheDocument();
    } else {
      expect(await screen.findByRole("heading", { name: "Esse jogo não está na sua biblioteca" })).toBeInTheDocument();
      expect(screen.queryByText("Lâmina do Norte")).toBeNull();
    }
  });

  it("id da biblioteca abre exatamente esse jogo", async () => {
    abrir("id=NPWR99997_00");
    expect(await screen.findByRole("heading", { level: 1, name: "Cidade Submersa" })).toBeInTheDocument();
    expect(screen.queryByText("Lâmina do Norte")).toBeNull();
  });

  it("sem id, abre o jogo mais recente", async () => {
    abrir("");
    expect(await screen.findByRole("heading", { level: 1, name: "Lâmina do Norte" })).toBeInTheDocument();
  });

  it("abas Agora e Roteiro: troca o painel e marca a aba ativa", async () => {
    abrir("id=NPWR99999_00");
    const agora = await screen.findByRole("tab", { name: "Agora" });
    const roteiro = screen.getByRole("tab", { name: "Roteiro" });
    expect(agora).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByText("Pegue os 3 colecionáveis da Ponte de Gelo")).toBeInTheDocument();

    fireEvent.click(roteiro);
    expect(roteiro).toHaveAttribute("aria-selected", "true");
    expect(agora).toHaveAttribute("aria-selected", "false");
    expect(await screen.findByRole("button", { name: /História principal/ })).toBeInTheDocument();
    expect(screen.getByRole("tabpanel")).toBeInTheDocument();
  });

  it("Marcar como feito traz o próximo passo e guarda o feito", async () => {
    abrir("id=NPWR99999_00");
    await screen.findByText("Pegue os 3 colecionáveis da Ponte de Gelo");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Marcar como feito" }));
    });
    expect(await screen.findByText("Derrote o Guardião sem usar poções")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Pegue os 3 colecionáveis da Ponte de Gelo")).toBeNull());
    const { passosFeitos } = await import("@/lib/api");
    expect(passosFeitos("NPWR99999_00")).toEqual(["Pegue os 3 colecionáveis da Ponte de Gelo"]);
  });

  it("?titulo= inválido mostra o erro em português, sem abrir outro jogo", async () => {
    abrir("titulo=../../eu");
    expect(await screen.findByRole("heading", { name: "Não deu para abrir esse jogo" })).toBeInTheDocument();
    expect(screen.getByText("Jogo inválido.")).toBeInTheDocument();
    expect(screen.queryByText("Lâmina do Norte")).toBeNull();
  });

  it("?titulo= de um jogo de fora da biblioteca abre aquele jogo, marcado como fora", async () => {
    abrir("titulo=PPSA99996");
    expect(await screen.findByText(/Fora da sua biblioteca/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: /^Maré Alta/ })).toBeInTheDocument();
    expect(screen.queryByText("Lâmina do Norte")).toBeNull();
  });

  it("?titulo= de um jogo da biblioteca abre esse jogo com o progresso (Lâmina do Norte II, não a I)", async () => {
    abrir("titulo=PPSA99990");
    expect(await screen.findByRole("heading", { level: 1, name: "Lâmina do Norte II" })).toBeInTheDocument();
    expect(screen.queryByText(/Fora da sua biblioteca/)).toBeNull();
  });
});
