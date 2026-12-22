import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { reduzirMovimento } from "./movimento-reduzido";

import { HeroiDoJogo } from "@/components/HeroiDoJogo";
import { jogosExemplo } from "@/lib/exemplo";
import type { MetaJogo } from "@/lib/tipos";

const jogo = jogosExemplo[0];
const meta: MetaJogo = {
  nome: jogo.nome,
  tema: "fantasia",
  cor_base: "#0f1e33",
  cor_destaque: "#9ccbff",
  generos: [],
  capa: "https://image.api.playstation.com/vulcan/capa.png",
  fundo: "https://image.api.playstation.com/vulcan/fundo.jpg",
};

describe("herói do guia", () => {
  beforeEach(() => reduzirMovimento(true));

  it("arte grande, capa em destaque, nome na fonte do tema e o progresso por cima", () => {
    const { container } = render(<HeroiDoJogo jogo={jogo} meta={meta} feitos={32} total={45} />);
    expect(screen.getByRole("heading", { level: 1, name: "Lâmina do Norte" })).toHaveClass("tema-titulo");
    expect(screen.getByRole("img", { name: "71% da platina, 32 de 45 troféus" })).toBeInTheDocument();
    expect(screen.getByText("Guia completo")).toBeInTheDocument();
    expect(container.querySelector(".heroi__fatos")).toHaveTextContent("32 de 45 troféus");
    expect(container.querySelector(".heroi__fatos")).toHaveTextContent("52 h jogadas");
    const arte = container.querySelector<HTMLImageElement>(".heroi__arte")!;
    expect(arte).toHaveAttribute("src", "https://image.api.playstation.com/vulcan/fundo.jpg?w=1600");
    expect(arte).toHaveAttribute("referrerpolicy", "no-referrer");
    expect(arte.closest("[aria-hidden='true']")).not.toBeNull();
    expect(container.querySelector(".heroi__capa img")).toHaveAttribute("referrerpolicy", "no-referrer");
    expect(container.querySelector(".heroi")).toHaveAttribute("data-arte", "sim");
  });

  it("com movimento reduzido, a arte já nasce no lugar (sem parallax nem escala)", () => {
    const { container } = render(<HeroiDoJogo jogo={jogo} meta={meta} feitos={32} total={45} />);
    const arte = container.querySelector<HTMLImageElement>(".heroi__arte")!;
    expect(arte.style.opacity === "" || arte.style.opacity === "1").toBe(true);
    expect(arte.style.transform).not.toMatch(/scale|translate/);
  });

  it("fora da biblioteca: mesma composição, sem anel, com o selo", () => {
    render(<HeroiDoJogo jogo={{ ...jogo, horas: null }} meta={meta} feitos={0} total={12} foraDaBiblioteca />);
    expect(screen.queryByRole("img", { name: /da platina/ })).toBeNull();
    expect(screen.getByText("Fora da sua biblioteca")).toBeInTheDocument();
    expect(screen.getByText("troféus", { exact: false })).toHaveTextContent("12 troféus");
  });

  it("sem arte (ou endereço que não é da PSN): fundo do tema e capa genérica com a inicial", () => {
    const { container } = render(<HeroiDoJogo jogo={jogo} meta={{ ...meta, capa: null, fundo: "http://exemplo.com/a.jpg" }} feitos={32} total={45} />);
    expect(container.querySelector(".heroi")).toHaveAttribute("data-arte", "nao");
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector(".heroi__capa--generica")).toHaveTextContent("L");
  });

  it("nomes longos ganham um tamanho menor", () => {
    render(<HeroiDoJogo jogo={{ ...jogo, nome: "Um Nome de Jogo Bem Comprido: Edição Definitiva" }} meta={meta} feitos={1} total={2} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveAttribute("data-tamanho", "longo");
  });
});
