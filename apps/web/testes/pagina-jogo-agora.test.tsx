import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { reduzirMovimento } from "./movimento-reduzido";

import type { ProximoPasso, RespostaEspecialista, Trofeu } from "@/lib/tipos";

// Aba Agora com a API controlada pelo teste: o passo guardado no aparelho, a conferência na PSN e as perguntas.
const controle = vi.hoisted(() => ({
  buscarProximoPasso: vi.fn(),
  passoGuardado: vi.fn(),
  lembrarPasso: vi.fn(),
  buscarTrofeus: vi.fn(),
  perguntarAoEspecialista: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("id=NPWR99999_00"),
  usePathname: () => "/jogo/",
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  buscarProximoPasso: controle.buscarProximoPasso,
  passoGuardado: controle.passoGuardado,
  lembrarPasso: controle.lembrarPasso,
  buscarTrofeus: controle.buscarTrofeus,
  perguntarAoEspecialista: controle.perguntarAoEspecialista,
}));

import PaginaJogo from "@/app/jogo/page";
import { ErroDaApi, passosFeitos } from "@/lib/api";
import { respostaExemplo } from "@/lib/exemplo";

const JOGO = "NPWR99999_00";

function adiado<T>() {
  let resolver!: (v: T) => void;
  let rejeitar!: (e: unknown) => void;
  const promessa = new Promise<T>((res, rej) => {
    resolver = res;
    rejeitar = rej;
  });
  return { promessa, resolver, rejeitar };
}

const passoA: ProximoPasso = { titulo: "Pegue os cristais da caverna", detalhe: "Atrás da cachoeira.", pontos_de_atencao: [], trofeu_id: 8 };
const passoB: ProximoPasso = { titulo: "Derrote o Guardião sem poções", detalhe: "Vale o troféu Mão Firme.", pontos_de_atencao: [] };

async function acharAviso(): Promise<HTMLElement> {
  return waitFor(() => {
    const el = document.querySelector<HTMLElement>(".trofeus-novos");
    if (!el) throw new Error("sem aviso de troféu novo");
    return el;
  });
}

const trofeu8: Trofeu = { id: 8, nivel: "prata", nome: "Colecionador do Gelo", descricao: "Encontre os 24 cristais", conquistado: false, progresso: "22/24" };

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  reduzirMovimento(true);
  Object.values(controle).forEach((f) => f.mockReset());
  controle.passoGuardado.mockReturnValue(null);
  controle.buscarTrofeus.mockResolvedValue([trofeu8]);
});

describe("aba Agora: próximo passo conferido na PSN", () => {
  it("abre com o passo guardado e só confere os troféus (sem pedir passo novo)", async () => {
    controle.passoGuardado.mockReturnValue(passoA);
    controle.buscarProximoPasso.mockReturnValue(new Promise(() => {}));
    render(<PaginaJogo />);
    expect(await screen.findByRole("heading", { name: passoA.titulo })).toBeInTheDocument();
    expect(await screen.findByText("Conferindo seus troféus na PSN…")).toBeInTheDocument();
    // Com passo na tela, nada da espera grande.
    expect(screen.queryByText("O Especialista está montando seu próximo passo…")).toBeNull();
    expect(controle.buscarProximoPasso).toHaveBeenCalledTimes(1);
    const pedido = controle.buscarProximoPasso.mock.calls[0][0];
    expect(pedido.jogoId).toBe(JOGO);
    expect(pedido.novo).toBeFalsy();
  });

  it("quando a API devolve outro passo, troca na tela e guarda (sem a lista de novos)", async () => {
    const resposta = adiado<ProximoPasso>();
    controle.passoGuardado.mockReturnValue(passoA);
    controle.buscarProximoPasso.mockReturnValue(resposta.promessa);
    render(<PaginaJogo />);
    await screen.findByRole("heading", { name: passoA.titulo });
    await act(async () => resposta.resolver({ ...passoB, trofeus_novos: ["Colecionador do Gelo"] }));
    expect(await screen.findByRole("heading", { name: passoB.titulo })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("heading", { name: passoA.titulo })).toBeNull());
    expect(screen.queryByText("Conferindo seus troféus na PSN…")).toBeNull();
    expect(controle.lembrarPasso).toHaveBeenCalledWith(JOGO, expect.objectContaining({ titulo: passoB.titulo, trofeus_novos: [] }));
  });

  it("mesmo passo guardado no servidor: fica na tela, sem aviso", async () => {
    controle.passoGuardado.mockReturnValue(passoB);
    controle.buscarProximoPasso.mockResolvedValue({ ...passoB, guardado: true, trofeus_novos: [] });
    render(<PaginaJogo />);
    await screen.findByRole("heading", { name: passoB.titulo });
    await waitFor(() => expect(controle.lembrarPasso).toHaveBeenCalled());
    expect(document.querySelector(".trofeus-novos")).toBeNull();
  });

  it("troféu novo: aviso positivo em cima do passo, com o nome em destaque", async () => {
    controle.passoGuardado.mockReturnValue(passoA);
    controle.buscarProximoPasso.mockResolvedValue({ ...passoB, trofeus_novos: ["This Was No Boat Accident"] });
    render(<PaginaJogo />);
    const aviso = await acharAviso();
    expect(within(aviso).getByText("This Was No Boat Accident").tagName).toBe("STRONG");
    expect(aviso).toHaveTextContent("Você conquistou This Was No Boat Accident!Seu próximo passo foi atualizado.");
    // Leitor de tela ouve uma vez, numa região que já estava na página.
    expect(screen.getAllByRole("status").some((s) => s.textContent === "Você conquistou This Was No Boat Accident! Seu próximo passo foi atualizado.")).toBe(true);
    // Em cima do passo (o passo novo entra logo depois que o antigo sai).
    const passo = await screen.findByRole("heading", { name: passoB.titulo });
    expect(aviso.compareDocumentPosition(passo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(within(aviso).getByRole("button", { name: "Fechar aviso de troféu novo" }));
    await waitFor(() => expect(document.querySelector(".trofeus-novos")).toBeNull());
  });

  it("troféus novos: no máximo 3 nomes, o resto vira um número", async () => {
    controle.buscarProximoPasso.mockResolvedValue({ ...passoB, trofeus_novos: ["Um", "Dois", "Três", "Quatro", "Cinco"] });
    render(<PaginaJogo />);
    const aviso = await acharAviso();
    expect(aviso.querySelectorAll("strong")).toHaveLength(3);
    expect(aviso).toHaveTextContent("Você conquistou Um, Dois, Três e mais 2 troféus!");
    expect(aviso).not.toHaveTextContent("Quatro");
  });

  it("troféu já conquistado nunca aparece como alvo do passo", async () => {
    controle.buscarProximoPasso.mockResolvedValue(passoA);
    controle.buscarTrofeus.mockResolvedValue([{ ...trofeu8, conquistado: true, conquistado_em: "2026-12-23T10:00:00Z" }]);
    render(<PaginaJogo />);
    await screen.findByRole("heading", { name: passoA.titulo });
    await waitFor(() => expect(controle.buscarTrofeus).toHaveBeenCalled());
    await act(async () => {});
    expect(screen.queryByText("Troféu deste passo")).toBeNull();
    expect(screen.queryByText(/Conquistado em/)).toBeNull();
  });

  it("troféu ainda não conquistado aparece como alvo", async () => {
    controle.buscarProximoPasso.mockResolvedValue(passoA);
    render(<PaginaJogo />);
    expect(await screen.findByText("Troféu deste passo")).toBeInTheDocument();
    expect(screen.getByText("Colecionador do Gelo")).toBeInTheDocument();
  });

  it("Marcar como feito pede com novo: true e mantém o passo na tela enquanto refaz", async () => {
    const segundo = adiado<ProximoPasso>();
    controle.buscarProximoPasso.mockResolvedValueOnce(passoA).mockReturnValueOnce(segundo.promessa);
    render(<PaginaJogo />);
    await screen.findByRole("heading", { name: passoA.titulo });
    await waitFor(() => expect(screen.getByRole("button", { name: "Marcar como feito" })).toBeEnabled());
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Marcar como feito" }));
    });
    expect(controle.buscarProximoPasso).toHaveBeenCalledTimes(2);
    expect(controle.buscarProximoPasso.mock.calls[1][0]).toMatchObject({ jogoId: JOGO, novo: true });
    expect(passosFeitos(JOGO)).toEqual([passoA.titulo]);
    // O passo continua, com a frase pequena em cima e o botão parado.
    expect(screen.getByRole("heading", { name: passoA.titulo })).toBeInTheDocument();
    expect(screen.getByText("Lendo seus troféus…")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Marcar como feito" })).toBeDisabled();
    expect(screen.queryByText("O Especialista está montando seu próximo passo…")).toBeNull();
    await act(async () => segundo.resolver(passoB));
    expect(await screen.findByRole("heading", { name: passoB.titulo })).toBeInTheDocument();
  });

  it("sem passo nenhum: a espera com frases", async () => {
    controle.buscarProximoPasso.mockReturnValue(new Promise(() => {}));
    render(<PaginaJogo />);
    expect(await screen.findByText("O Especialista está montando seu próximo passo…")).toBeInTheDocument();
    expect(screen.getByText("Lendo seus troféus…")).toBeInTheDocument();
    expect(screen.queryByText("Conferindo seus troféus na PSN…")).toBeNull();
  });

  it("erro ao conferir: o passo guardado continua e dá para tentar de novo do mesmo jeito", async () => {
    controle.passoGuardado.mockReturnValue(passoA);
    controle.buscarProximoPasso.mockRejectedValueOnce(new ErroDaApi("A PSN não respondeu. Tente de novo em instantes.", 503)).mockReturnValue(new Promise(() => {}));
    render(<PaginaJogo />);
    expect(await screen.findByRole("alert")).toHaveTextContent("A PSN não respondeu");
    expect(screen.getByRole("heading", { name: passoA.titulo })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(controle.buscarProximoPasso).toHaveBeenCalledTimes(2);
    expect(controle.buscarProximoPasso.mock.calls[1][0].novo).toBeFalsy();
  });
});

describe("aba Agora: dúvidas como bate-papo", () => {
  const resposta1: RespostaEspecialista = { ...respostaExemplo, resposta: "Fale com **Brann** na forja.", passos: ["Aceite Aço Antigo.", "Volte à forja."] };
  const resposta2: RespostaEspecialista = { ...respostaExemplo, resposta: "Depois siga para a mina abandonada.", passos: ["Pegue a tocha."] };

  async function perguntar(texto: string) {
    fireEvent.change(screen.getByLabelText("Sua dúvida"), { target: { value: texto } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /^Perguntar/ }));
    });
  }

  it("duas perguntas viram uma conversa em ordem, e a segunda leva a primeira como contexto", async () => {
    controle.buscarProximoPasso.mockResolvedValue(passoB);
    controle.perguntarAoEspecialista.mockResolvedValueOnce(resposta1).mockResolvedValueOnce(resposta2);
    render(<PaginaJogo />);
    await screen.findByLabelText("Sua dúvida");

    await perguntar("Onde fica o ferreiro?");
    await screen.findByText("Brann");
    expect(controle.perguntarAoEspecialista.mock.calls[0][0]).toMatchObject({ jogoId: JOGO, pergunta: "Onde fica o ferreiro?", conversa: [] });

    await perguntar("E depois disso?");
    await screen.findByText("Depois siga para a mina abandonada.");
    expect(controle.perguntarAoEspecialista.mock.calls[1][0].conversa).toEqual([
      { pergunta: "Onde fica o ferreiro?", resposta: "Fale com Brann na forja.\n\nPasso a passo:\n1. Aceite Aço Antigo.\n2. Volte à forja." },
    ]);

    const turnos = screen.getAllByRole("article").filter((a) => a.matches(".turno"));
    expect(turnos.map((t) => t.getAttribute("aria-label"))).toEqual(["Você perguntou", "Especialista respondeu", "Você perguntou", "Especialista respondeu"]);
    expect(turnos[0]).toHaveTextContent("Onde fica o ferreiro?");
    expect(turnos[2]).toHaveTextContent("E depois disso?");
    expect(screen.getByText(/^Resposta pronta\. E depois disso\?$/)).toBeInTheDocument();

    const salvo = JSON.parse(sessionStorage.getItem(`rp_conversa_${JOGO}`) ?? "[]") as { pergunta: string }[];
    expect(salvo.map((i) => i.pergunta)).toEqual(["Onde fica o ferreiro?", "E depois disso?"]);
  });

  it("Nova conversa limpa a conversa do jogo", async () => {
    controle.buscarProximoPasso.mockResolvedValue(passoB);
    controle.perguntarAoEspecialista.mockResolvedValue(resposta1);
    render(<PaginaJogo />);
    await screen.findByLabelText("Sua dúvida");
    await perguntar("Onde fica o ferreiro?");
    await screen.findByText("Brann");
    fireEvent.click(screen.getByRole("button", { name: "Nova conversa" }));
    fireEvent.click(screen.getByRole("button", { name: "Apagar conversa" }));
    expect(screen.queryAllByRole("article").filter((a) => a.matches(".turno"))).toHaveLength(0);
    expect(sessionStorage.getItem(`rp_conversa_${JOGO}`)).toBeNull();
    expect(screen.getByText(/Pergunte o que quiser deste jogo/)).toBeInTheDocument();
  });
});
