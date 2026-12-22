import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { reduzirMovimento } from "./movimento-reduzido";

const estado = vi.hoisted(() => ({ busca: "" }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(estado.busca),
  usePathname: () => "/platina/",
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  buscarPlatinas: vi.fn(),
}));

import PaginaPlatina from "@/app/platina/page";
import { buscarPlatinas } from "@/lib/api";
import { platinasNovas } from "@/lib/celebradas";
import type { MetaJogo, Platina } from "@/lib/tipos";

const meta = (nome: string, jogo_id: string): MetaJogo => ({ nome, jogo_id, tema: "narrativa", cor_base: "#0c2a2a", cor_destaque: "#6fe0c8", generos: [] });

const PLATINAS: Platina[] = [
  { jogo_id: "NPWR99997_00", nome: "Cidade Submersa", data: "2026-09-02T00:00:00Z", horas: 41, trofeus: 39, meta: meta("Cidade Submersa", "NPWR99997_00") },
  { jogo_id: "NPWR00010_00", nome: "Maré Alta", data: "2026-11-20T00:00:00Z", horas: null, trofeus: 50, meta: meta("Maré Alta", "NPWR00010_00") },
];

function abrir(busca: string, platinas = PLATINAS) {
  estado.busca = busca;
  vi.mocked(buscarPlatinas).mockResolvedValue({ platinas, completo: true });
  return render(<PaginaPlatina />);
}

describe("página da celebração (/platina/)", () => {
  beforeEach(() => {
    localStorage.clear();
    reduzirMovimento(true);
    vi.mocked(buscarPlatinas).mockReset();
  });

  it("jogo não platinado: mostra 'Essa celebração ainda não é sua' e nenhuma celebração", async () => {
    abrir("id=NPWR99998_00");
    expect(await screen.findByRole("heading", { name: "Essa celebração ainda não é sua" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver minha estante" }).getAttribute("href")).toMatch(/^\/perfil\/?$/);
    expect(screen.queryByText("Platina")).toBeNull();
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  });

  it("sem id, também não inventa uma celebração", async () => {
    abrir("");
    expect(await screen.findByRole("heading", { name: "Essa celebração ainda não é sua" })).toBeInTheDocument();
    expect(screen.queryByText("Cidade Submersa")).toBeNull();
  });

  it("sem nenhuma platina na conta, mostra o aviso", async () => {
    abrir("id=NPWR99997_00", []);
    expect(await screen.findByRole("heading", { name: "Essa celebração ainda não é sua" })).toBeInTheDocument();
  });

  it("jogo platinado: celebra com o nome do jogo e a posição pela data", async () => {
    abrir("id=NPWR00010_00");
    expect(await screen.findByRole("heading", { level: 1, name: "Maré Alta" })).toBeInTheDocument();
    // Maré Alta é a 2ª platina (a Cidade Submersa veio antes).
    expect(screen.getByText("2ª")).toBeInTheDocument();
    // Sem horas, a linha some.
    expect(screen.queryByText("jogadas")).toBeNull();
  });

  it("a primeira platina ganha a conquista 'Primeira platina'", async () => {
    abrir("id=NPWR99997_00");
    expect(await screen.findByRole("heading", { level: 1, name: "Cidade Submersa" })).toBeInTheDocument();
    expect(screen.getByText("1ª")).toBeInTheDocument();
    expect(screen.getByText("Primeira platina")).toBeInTheDocument();
  });

  it("ver a celebração marca a platina como celebrada", async () => {
    platinasNovas([]); // aparelho que já passou pelo Início
    abrir("id=NPWR00010_00");
    await screen.findByRole("heading", { level: 1, name: "Maré Alta" });
    expect(platinasNovas(["NPWR00010_00"])).toEqual([]);
  });

  it("erro ao buscar as platinas aparece como alerta", async () => {
    estado.busca = "id=NPWR99997_00";
    vi.mocked(buscarPlatinas).mockRejectedValue(new Error("A PSN não respondeu. Tente de novo em instantes."));
    render(<PaginaPlatina />);
    expect(await screen.findByRole("alert")).toHaveTextContent("A PSN não respondeu");
  });
});
