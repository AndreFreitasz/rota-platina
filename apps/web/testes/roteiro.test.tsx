import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { reduzirMovimento } from "./movimento-reduzido";

import { Roteiro } from "@/components/Roteiro";
import { resumoExemplo, roteiroExemplo } from "@/lib/exemplo";
import type { EtapaRoteiro, Fonte, ResumoRoteiro, Video } from "@/lib/tipos";

// Etapa no formato do roteiro v3: horas, onde e "como" em cada troféu.
const etapasV3: EtapaRoteiro[] = [
  {
    numero: 1,
    titulo: "História principal",
    descricao: "Jogue a história no seu ritmo.",
    nivel: "ouro",
    feitos: 1,
    total: 3,
    horas: "8–10 h",
    onde: "Capítulos 1 a 4",
    trofeus: [
      { id: 1, nivel: "bronze", nome: "Primeiro Passo", descricao: "Termine o prólogo", conquistado: true },
      {
        id: 4,
        nivel: "prata",
        nome: "Palavra do Ferreiro",
        descricao: "Faça a missão do ferreiro",
        conquistado: false,
        perdivel: true,
        como: "Fale com Brann na forja antes de abrir o portão norte.",
        icone: "https://image.api.playstation.com/trophy/np/ferreiro.png",
        raridade: 4.2,
      },
      { id: 6, nivel: "prata", nome: "Amigo do Vilarejo", descricao: "Ajude 10 moradores", conquistado: false, progresso: "7/10" },
    ],
  },
  {
    numero: 2,
    titulo: "Platina",
    descricao: "Tudo feito? A platina aparece sozinha.",
    nivel: "platina",
    feitos: 0,
    total: 1,
    trofeus: [{ id: 0, nivel: "platina", nome: "Senhor do Norte", descricao: "Conquiste todos os troféus", conquistado: false }],
  },
];

const fontes: Fonte[] = [
  { titulo: "Guia de troféus", url: "https://psnprofiles.com/guide/exemplo" },
  { titulo: "Link ruim", url: "javascript:alert(1)" },
  { titulo: "Sem https", url: "http://psnprofiles.com/guide/exemplo" },
  { titulo: "Com usuário", url: "https://a@psnprofiles.com/guide" },
  { titulo: "Com dados", url: "data:text/html,oi" },
];
const videos: Video[] = [
  // A URL recebida é ignorada: o link sai sempre do ID.
  { titulo: "Missão do ferreiro completa", url: "https://outro-site.exemplo/watch?v=abcdefghijk", youtube_id: "abcdefghijk" },
  { titulo: "ID inválido", url: "https://www.youtube.com/watch?v=curto", youtube_id: "curto" },
];

describe("Roteiro da platina", () => {
  beforeEach(() => reduzirMovimento(true));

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

  it("mostra o resumo com os perdíveis e o medidor de dificuldade", () => {
    render(<Roteiro resumo={resumoExemplo} etapas={roteiroExemplo} />);
    expect(screen.getByText("Perdíveis").nextSibling).toHaveTextContent("2");
    const medidor = screen.getByRole("meter", { name: "Dificuldade 4 de 10" });
    expect(medidor).toHaveAttribute("aria-valuenow", "4");
    expect(screen.getByText("Antes de começar")).toBeInTheDocument();
  });

  it("campo sem dado some: nada de '—', 'null' nem medidor zerado", () => {
    const vazio: ResumoRoteiro = { dificuldade: 0, tempo: "—", jogadas: 1, perdiveis: 0, online: false, dicas: [] };
    const { container } = render(<Roteiro resumo={vazio} etapas={etapasV3} />);
    expect(screen.queryByRole("meter")).toBeNull();
    expect(screen.queryByText("Tempo")).toBeNull();
    expect(screen.queryByText("Antes de começar")).toBeNull();
    expect(container.textContent).not.toMatch(/null|undefined/);
  });

  it("troféu mostra nível, descrição da PSN, como conquistar, perdível, progresso e raridade", () => {
    render(<Roteiro resumo={resumoExemplo} etapas={etapasV3} />);
    expect(screen.getByText("8–10 h")).toBeInTheDocument();
    expect(screen.getByText("Capítulos 1 a 4")).toBeInTheDocument();
    const cartao = screen.getByRole("heading", { name: "Palavra do Ferreiro" }).closest(".trofeu-cartao") as HTMLElement;
    expect(within(cartao).getByText("Prata")).toBeInTheDocument();
    expect(within(cartao).getByText("Faça a missão do ferreiro")).toBeInTheDocument();
    expect(within(cartao).getByText("Como conquistar")).toBeInTheDocument();
    expect(within(cartao).getByText(/Fale com Brann/)).toBeInTheDocument();
    expect(within(cartao).getByText("Perdível")).toBeInTheDocument();
    expect(within(cartao).getByText(/4,2%/)).toBeInTheDocument();
    // O ícone da PSN é decorativo (o nome está ao lado).
    expect(cartao.querySelector("img")).toHaveAttribute("alt", "");
    expect(screen.getByText("7/10")).toBeInTheDocument();
  });

  it("filtro Faltam / Todos: os conquistados só aparecem em Todos", () => {
    render(<Roteiro resumo={resumoExemplo} etapas={etapasV3} />);
    expect(screen.getByRole("button", { name: /Faltam/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByText("Primeiro Passo")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ver o conquistado" }));
    expect(screen.getByRole("button", { name: /Todos/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Primeiro Passo")).toBeInTheDocument();
  });

  it("fontes e vídeos no fim: abrem em nova aba e link estranho não entra", () => {
    render(<Roteiro resumo={resumoExemplo} etapas={etapasV3} fontes={fontes} videos={videos} />);
    const fonte = screen.getByRole("link", { name: /Guia de troféus/ });
    expect(fonte).toHaveAttribute("target", "_blank");
    expect(fonte).toHaveAttribute("rel", "noopener noreferrer");
    expect(fonte).toHaveTextContent("psnprofiles.com");
    for (const ruim of ["Link ruim", "Sem https", "Com usuário", "Com dados", "ID inválido"]) expect(screen.queryByText(ruim)).toBeNull();
    const video = screen.getByRole("link", { name: /Assistir no YouTube: Missão do ferreiro completa/ });
    expect(video).toHaveAttribute("href", "https://www.youtube.com/watch?v=abcdefghijk");
    expect(video).toHaveAttribute("rel", "noopener noreferrer");
    const miniatura = video.closest(".video")?.querySelector("img");
    expect(miniatura).toHaveAttribute("src", "https://i.ytimg.com/vi/abcdefghijk/mqdefault.jpg");
    expect(miniatura).toHaveAttribute("alt", "");
  });
});
