import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { reduzirMovimento } from "./movimento-reduzido";

import { Especialista, type ItemConversa } from "@/components/Especialista";
import { respostaExemplo } from "@/lib/exemplo";
import type { RespostaEspecialista } from "@/lib/tipos";

const resposta: RespostaEspecialista = {
  ...respostaExemplo,
  resposta: "Primeiro parágrafo.\n\nSegundo parágrafo.",
  fontes: [{ titulo: "Guia de troféus", url: "https://psnprofiles.com/guide/exemplo" }],
  videos: [{ titulo: "Ferreiro passo a passo", url: "https://www.youtube.com/watch?v=abcdefghijk", youtube_id: "abcdefghijk" }],
};

function montar(props: Partial<Parameters<typeof Especialista>[0]> = {}) {
  const aoPerguntar = vi.fn();
  const { container } = render(<Especialista aoEscolherCapitulo={() => {}} aoPerguntar={aoPerguntar} {...props} />);
  return {
    aoPerguntar,
    campo: screen.getByLabelText("Sua dúvida") as HTMLTextAreaElement,
    botao: container.querySelector('button[type="submit"]') as HTMLButtonElement,
  };
}

describe("Especialista: caixa de pergunta", () => {
  beforeEach(() => reduzirMovimento(true));

  it("textarea de 1.000 caracteres com contador e pelo menos 4 linhas", () => {
    const { campo } = montar();
    expect(campo.tagName).toBe("TEXTAREA");
    expect(campo).toHaveAttribute("maxLength", "1000");
    expect(campo.rows).toBeGreaterThanOrEqual(4);
    fireEvent.change(campo, { target: { value: "Onde fica o ferreiro?" } });
    expect(screen.getByText("21/1000")).toBeInTheDocument();
  });

  it("Perguntar fica desabilitado com menos de 3 caracteres", () => {
    const { campo, botao } = montar();
    expect(botao).toBeDisabled();
    fireEvent.change(campo, { target: { value: "oi" } });
    expect(botao).toBeDisabled();
    fireEvent.change(campo, { target: { value: "Onde?" } });
    expect(botao).toBeEnabled();
  });

  it("o botão envia; Enter quebra linha e Ctrl/Cmd+Enter envia", () => {
    const { campo, botao, aoPerguntar } = montar();
    fireEvent.change(campo, { target: { value: "Como termino a missão do ferreiro?" } });
    fireEvent.keyDown(campo, { key: "Enter" });
    expect(aoPerguntar).not.toHaveBeenCalled();
    fireEvent.keyDown(campo, { key: "Enter", ctrlKey: true });
    expect(aoPerguntar).toHaveBeenLastCalledWith("Como termino a missão do ferreiro?", false);
    expect(campo.value).toBe("");

    fireEvent.change(campo, { target: { value: "E o troféu Mão Firme?" } });
    fireEvent.keyDown(campo, { key: "Enter", metaKey: true });
    expect(aoPerguntar).toHaveBeenCalledTimes(2);

    fireEvent.change(campo, { target: { value: "Onde ficam os cristais?" } });
    fireEvent.click(botao);
    expect(aoPerguntar).toHaveBeenCalledTimes(3);
  });

  it("durante a pesquisa mostra a espera e não deixa enviar outra", () => {
    const { campo, aoPerguntar } = montar({ pendente: "Como termino a missão do ferreiro?" });
    expect(screen.getByText("Pesquisando em guias de troféus e no YouTube…")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pesquisando…" })).toBeDisabled();
    fireEvent.change(campo, { target: { value: "Outra pergunta" } });
    fireEvent.keyDown(campo, { key: "Enter", ctrlKey: true });
    expect(aoPerguntar).not.toHaveBeenCalled();
  });

  it("erro com Tentar de novo", () => {
    const aoTentarDeNovo = vi.fn();
    montar({ erro: "Demorou mais que o normal para responder.", aoTentarDeNovo });
    expect(screen.getByRole("alert")).toHaveTextContent("Demorou mais que o normal");
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(aoTentarDeNovo).toHaveBeenCalledOnce();
  });
});

describe("Especialista: cartão de resposta", () => {
  beforeEach(() => reduzirMovimento(true));

  const conversa: ItemConversa[] = [
    { id: 2, pergunta: "Como termino a missão do ferreiro?", resposta },
    { id: 1, pergunta: "Pergunta mais antiga", resposta: { ...resposta, fontes: [{ titulo: "Fonte antiga", url: "https://powerpyx.com/x" }], videos: [] } },
  ];

  it("parágrafos, onde, tempo, perdíveis, passos numerados, vídeos e fontes", () => {
    montar({ conversa });
    const atual = screen.getByText("Como termino a missão do ferreiro?").closest("article") as HTMLElement;
    expect(within(atual).getByText("Primeiro parágrafo.")).toBeInTheDocument();
    expect(within(atual).getByText("Segundo parágrafo.")).toBeInTheDocument();
    expect(within(atual).getByText("Onde")).toBeInTheDocument();
    expect(within(atual).getByText("Tempo")).toBeInTheDocument();
    expect(within(atual).getByText("Perdível")).toBeInTheDocument();
    expect(within(atual).getByRole("heading", { name: "Passo a passo" })).toBeInTheDocument();
    const lista = atual.querySelector("ol.passos") as HTMLOListElement;
    expect(lista.tagName).toBe("OL");
    expect(lista.querySelectorAll("li")).toHaveLength(respostaExemplo.passos.length);
    expect(within(atual).getByRole("link", { name: /Assistir no YouTube: Ferreiro passo a passo/ })).toHaveAttribute("target", "_blank");
    expect(within(atual).getByRole("link", { name: /Guia de troféus/ })).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("a mais recente fica no topo e as fontes das anteriores continuam visíveis", () => {
    montar({ conversa });
    const perguntas = screen.getAllByText(/Como termino a missão do ferreiro\?|Pergunta mais antiga/);
    expect(perguntas[0]).toHaveTextContent("Como termino a missão do ferreiro?");
    expect(screen.getByRole("link", { name: /Fonte antiga/ })).toBeVisible();
    expect(document.querySelector("details")).toBeNull();
  });

  it("anuncia a resposta pronta para leitor de tela", () => {
    montar({ conversa });
    expect(screen.getByText(/^Resposta pronta\./)).toBeInTheDocument();
  });

  it("sem onde e sem tempo, os chips somem", () => {
    montar({ conversa: [{ id: 3, pergunta: "Sem lugar", resposta: { ...resposta, onde: null, tempo: null } }] });
    expect(screen.queryByText("Onde")).toBeNull();
    expect(screen.queryByText("Tempo")).toBeNull();
  });
});
