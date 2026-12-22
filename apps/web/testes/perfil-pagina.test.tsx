import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(""),
  usePathname: () => "/perfil/",
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

import { reduzirMovimento } from "./movimento-reduzido";

import Perfil from "@/app/perfil/page";
import { EditorPerfil } from "@/components/EditorPerfil";
import { Vitrine } from "@/components/Vitrine";
import { buscarEu, buscarPlatinas, cadastrar, conectarPsn, salvarPerfil } from "@/lib/api";
import { SessaoProvider, useSessao } from "@/lib/sessao";
import type { Moldura } from "@/lib/tipos";

function ComSessao({ children }: { children: React.ReactNode }) {
  const { usuario } = useSessao();
  return usuario ? <>{children}</> : null;
}

function montar(ui: React.ReactNode) {
  return render(
    <SessaoProvider>
      <ComSessao>{ui}</ComSessao>
    </SessaoProvider>,
  );
}

const MOLDURAS: Moldura[] = [
  { id: "pedra", nome: "Pedra bruta", requisito: "Sempre disponível", desbloqueada: true },
  { id: "bronze", nome: "Bronze", requisito: "100 troféus", desbloqueada: true },
  { id: "prata", nome: "Lapidada", requisito: "Nível 10", desbloqueada: false },
  { id: "ouro", nome: "Facetada", requisito: "Nível 25", desbloqueada: false },
];

beforeEach(async () => {
  localStorage.clear();
  reduzirMovimento(true);
  await cadastrar({ nome: "Ana Souza", email: "ana@exemplo.com", senha: "12345678" });
  await conectarPsn("AnaJoga");
});

describe("EditorPerfil: moldura e vitrine", () => {
  it("molduras bloqueadas aparecem com cadeado e o requisito, e não dá para escolher", async () => {
    montar(<EditorPerfil aoFechar={vi.fn()} molduras={MOLDURAS} platinas={[]} />);
    const grupo = await screen.findByRole("radiogroup", { name: "Moldura da foto" });
    const facetada = within(grupo).getByRole("radio", { name: "Facetada, bloqueada. Libera com Nível 25" });
    expect(facetada).toHaveAttribute("aria-disabled", "true");
    expect(within(grupo).getByText("Nível 25")).toBeInTheDocument();
    // Sem escolha salva, vale a melhor liberada.
    expect(within(grupo).getByRole("radio", { name: "Bronze" })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(facetada);
    expect(facetada).toHaveAttribute("aria-checked", "false");
    expect(within(grupo).getByRole("radio", { name: "Bronze" })).toHaveAttribute("aria-checked", "true");
  });

  it("setas pulam as bloqueadas", async () => {
    montar(<EditorPerfil aoFechar={vi.fn()} molduras={MOLDURAS} platinas={[]} />);
    const grupo = await screen.findByRole("radiogroup", { name: "Moldura da foto" });
    const bronze = within(grupo).getByRole("radio", { name: "Bronze" });
    bronze.focus();
    fireEvent.keyDown(bronze, { key: "ArrowRight" });
    expect(within(grupo).getByRole("radio", { name: "Pedra bruta" })).toHaveAttribute("aria-checked", "true");
  });

  it("salva a moldura escolhida e a vitrine na ordem do toque, no máximo 3", async () => {
    const { platinas } = await buscarPlatinas();
    const aoFechar = vi.fn();
    montar(<EditorPerfil aoFechar={aoFechar} molduras={MOLDURAS} platinas={platinas} />);
    const grupo = await screen.findByRole("radiogroup", { name: "Moldura da foto" });
    fireEvent.click(within(grupo).getByRole("radio", { name: "Pedra bruta" }));

    fireEvent.click(screen.getByRole("button", { name: "Maré Alta" }));
    fireEvent.click(screen.getByRole("button", { name: "Cidade Submersa" }));
    expect(screen.getByRole("button", { name: "Maré Alta, 1ª na vitrine" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("2 de 3")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Lâmina do Norte II" }));
    expect(screen.getByRole("status")).toHaveTextContent("Vitrine cheia");

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Salvar perfil" }));
    });
    await waitFor(() => expect(aoFechar).toHaveBeenCalled());
    expect(await buscarEu()).toMatchObject({ moldura: "pedra", vitrine: ["NPWR99995_00", "NPWR99997_00", "NPWR99996_00"] });
  });

  it("tirar uma da vitrine libera a vaga", async () => {
    await salvarPerfil({ vitrine: ["NPWR99995_00", "NPWR99997_00", "NPWR99996_00"] });
    const { platinas } = await buscarPlatinas();
    montar(<EditorPerfil aoFechar={vi.fn()} molduras={MOLDURAS} platinas={platinas} />);
    const cidade = await screen.findByRole("button", { name: "Cidade Submersa, 2ª na vitrine" });
    fireEvent.click(cidade);
    expect(screen.getByRole("button", { name: "Lâmina do Norte II, 2ª na vitrine" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cidade Submersa" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("Vitrine", () => {
  it("carregando, sem platinas e automática", async () => {
    const { platinas } = await buscarPlatinas();
    const escolher = vi.fn();
    const { container, rerender } = render(<Vitrine platinas={null} aoEscolher={escolher} />);
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    rerender(<Vitrine platinas={[]} aoEscolher={escolher} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<Vitrine platinas={platinas} ids={[]} aoEscolher={escolher} />);
    expect(screen.getByText("As mais recentes")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Escolher as 3" }));
    expect(escolher).toHaveBeenCalled();
  });

  it("escolhidas: cada uma leva à celebração da platina, com o tema do jogo", async () => {
    const { platinas } = await buscarPlatinas();
    render(<Vitrine platinas={platinas} ids={["NPWR99997_00"]} aoEscolher={vi.fn()} />);
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAccessibleName("Cidade Submersa, platina em destaque: ver a celebração");
    expect(links[0].getAttribute("href")).toMatch(/^\/platina\/?\?id=NPWR99997_00$/);
    expect(links[0].style.getPropertyValue("--tema-destaque")).toBe("#6fe0c8");
    expect(screen.queryByText("As mais recentes")).toBeNull();
  });
});

describe("página do Perfil (modo demonstração)", () => {
  it("topo, vitrine, números da PSN, conquistas, estante e horas", async () => {
    montar(<Perfil />);
    expect(await screen.findByRole("heading", { level: 1, name: "Ana Souza" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: /Vitrine/ })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Nível PSN" })).toBeInTheDocument();
    expect(within(document.querySelector<HTMLElement>(".perfil-topo")!).getByText("Nível 8 · Pedra bruta")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Conquistas" })).toBeInTheDocument();
    expect(screen.getByText("Primeira platina")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Estante de platinas" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Horas por jogo" })).toBeInTheDocument();
    // Próxima moldura: a primeira bloqueada do resumo de exemplo.
    expect(screen.getByText("Libera com nível 10")).toBeInTheDocument();
    // A moldura em uso (sem escolha): a melhor liberada no exemplo é a de bronze.
    expect(document.querySelector(".perfil-topo .avatar-moldura")).toHaveAttribute("data-moldura", "bronze");
  });

  it("Editar perfil abre o editor; trocar a moldura muda a prévia no topo", async () => {
    montar(<Perfil />);
    await screen.findByRole("heading", { name: "Nível PSN" });
    fireEvent.click(screen.getByRole("button", { name: "Editar perfil" }));
    const grupo = await screen.findByRole("radiogroup", { name: "Moldura da foto" });
    fireEvent.click(within(grupo).getByRole("radio", { name: "Pedra bruta" }));
    expect(document.querySelector(".perfil-topo .avatar-moldura")).toHaveAttribute("data-moldura", "pedra");
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(document.querySelector(".perfil-topo .avatar-moldura")).toHaveAttribute("data-moldura", "bronze"));
  });

  it("Escolher as 3 abre o editor na vitrine", async () => {
    montar(<Perfil />);
    fireEvent.click(await screen.findByRole("button", { name: "Escolher as 3" }));
    expect(await screen.findByRole("group", { name: /Vitrine/ })).toBeInTheDocument();
  });
});
