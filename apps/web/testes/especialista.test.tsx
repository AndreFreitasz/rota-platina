import { act, fireEvent, render, renderHook, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { reduzirMovimento } from "./movimento-reduzido";

import { textoDoTurno } from "@/components/CartaoResposta";
import { Especialista, turnosDaConversa, useConversa, type ItemConversa } from "@/components/Especialista";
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
  const { container, rerender } = render(<Especialista aoEscolherCapitulo={() => {}} aoPerguntar={aoPerguntar} {...props} />);
  return {
    aoPerguntar,
    container,
    rerender: (novas: Partial<Parameters<typeof Especialista>[0]>) =>
      rerender(<Especialista aoEscolherCapitulo={() => {}} aoPerguntar={aoPerguntar} {...props} {...novas} />),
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

describe("Especialista: bate-papo", () => {
  beforeEach(() => reduzirMovimento(true));

  // Da mais antiga para a mais nova.
  const conversa: ItemConversa[] = [
    { id: 1, pergunta: "Pergunta mais antiga", resposta: { ...resposta, fontes: [{ titulo: "Fonte antiga", url: "https://powerpyx.com/x" }], videos: [] } },
    { id: 2, pergunta: "Como termino a missão do ferreiro?", resposta },
  ];

  const turnos = () => screen.getAllByRole("article").filter((a) => a.matches(".turno"));

  it("cada resposta continua completa: parágrafos, onde, tempo, perdíveis, passos numerados, vídeos e fontes", () => {
    montar({ conversa });
    const atual = screen.getAllByRole("article", { name: "Especialista respondeu" })[1];
    expect(within(atual).getByText("Primeiro parágrafo.")).toBeInTheDocument();
    expect(within(atual).getByText("Segundo parágrafo.")).toBeInTheDocument();
    expect(within(atual).getByText("Onde")).toBeInTheDocument();
    expect(within(atual).getByText("Tempo")).toBeInTheDocument();
    expect(within(atual).getByText("Perdível")).toBeInTheDocument();
    expect(within(atual).getByRole("heading", { name: "Passo a passo" })).toBeInTheDocument();
    const lista = atual.querySelector("ol.passos") as HTMLOListElement;
    expect(lista.querySelectorAll("li")).toHaveLength(respostaExemplo.passos.length);
    expect(within(atual).getByRole("link", { name: /Assistir no YouTube: Ferreiro passo a passo/ })).toHaveAttribute("target", "_blank");
    expect(within(atual).getByRole("link", { name: /Guia de troféus/ })).toHaveAttribute("rel", "noopener noreferrer");
    // A pergunta fica no balão, não repetida dentro da resposta.
    expect(within(atual).queryByText("Você perguntou")).toBeNull();
    expect(within(atual).queryByText("Como termino a missão do ferreiro?")).toBeNull();
  });

  it("ordem cronológica: pergunta em balão, resposta com o selo do Especialista, a mais nova embaixo", () => {
    montar({ conversa });
    expect(turnos().map((t) => t.getAttribute("aria-label"))).toEqual(["Você perguntou", "Especialista respondeu", "Você perguntou", "Especialista respondeu"]);
    const [primeira, , segunda] = turnos();
    expect(primeira).toHaveTextContent("Pergunta mais antiga");
    expect(segunda).toHaveTextContent("Como termino a missão do ferreiro?");
    expect(primeira.querySelector(".balao")).not.toBeNull();
    expect(turnos()[1].querySelector(".turno__autor")).toHaveTextContent("Especialista");
    // As fontes das anteriores continuam à vista, sem nada para abrir.
    expect(screen.getByRole("link", { name: /Fonte antiga/ })).toBeVisible();
    expect(document.querySelector("details")).toBeNull();
    // Só a última resposta tem o destaque do tema.
    const cartoes = document.querySelectorAll(".resposta");
    expect(cartoes[0]).toHaveClass("resposta--anterior");
    expect(cartoes[1]).not.toHaveClass("resposta--anterior");
  });

  it("a espera fica no lugar da próxima resposta e o campo vem depois da conversa", () => {
    const { container } = montar({ conversa, pendente: "E depois disso, para onde eu vou?", pendenteDesde: Date.now() });
    const ultimo = turnos().at(-1) as HTMLElement;
    expect(ultimo).toHaveAccessibleName("Você perguntou");
    expect(ultimo).toHaveTextContent("E depois disso, para onde eu vou?");
    const espera = container.querySelector(".conversa .espera") as HTMLElement;
    expect(espera).not.toBeNull();
    expect(ultimo.compareDocumentPosition(espera) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const form = container.querySelector("form.pergunta-caixa") as HTMLElement;
    const lista = container.querySelector(".conversa") as HTMLElement;
    expect(lista.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  describe("rolagem", () => {
    const rolar = vi.fn();
    beforeEach(() => {
      rolar.mockReset();
      Element.prototype.scrollIntoView = rolar;
    });
    afterEach(() => {
      delete (Element.prototype as Partial<Element>).scrollIntoView;
    });

    it("ao mandar, vai até a pergunta (direto, com movimento reduzido)", () => {
      const { rerender } = montar({ conversa });
      expect(rolar).not.toHaveBeenCalled();
      rerender({ pendente: "E depois disso?", pendenteDesde: Date.now() });
      expect(rolar).toHaveBeenCalledTimes(1);
      expect(rolar).toHaveBeenLastCalledWith({ behavior: "auto", block: "start" });
      expect(rolar.mock.contexts[0]).toHaveTextContent("E depois disso?");
    });

    it("quando a resposta chega com o início à vista, a tela fica parada (nada de pular para o fim)", () => {
      const { rerender } = montar({ conversa: conversa.slice(0, 1) });
      rerender({ pendente: "Como termino a missão do ferreiro?", pendenteDesde: Date.now() });
      rolar.mockReset();
      rerender({ pendente: null, conversa });
      expect(rolar).not.toHaveBeenCalled();
    });

    it("se o início da resposta ficou escondido acima, volta até ele (o começo, não o fim)", () => {
      const medir = vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ top: -600, bottom: 200 } as DOMRect);
      const { rerender } = montar({ conversa: conversa.slice(0, 1) });
      rerender({ pendente: "Como termino a missão do ferreiro?", pendenteDesde: Date.now() });
      rolar.mockReset();
      rerender({ pendente: null, conversa });
      expect(rolar).toHaveBeenCalledTimes(1);
      expect(rolar).toHaveBeenLastCalledWith({ behavior: "auto", block: "start" });
      expect(rolar.mock.contexts[0]).toHaveAccessibleName("Especialista respondeu");
      medir.mockRestore();
    });
  });

  it("anuncia uma vez a resposta que chega; a conversa guardada não é anunciada", () => {
    const { rerender } = montar({ conversa: conversa.slice(0, 1) });
    const regiao = document.querySelector('[aria-live="polite"]') as HTMLElement;
    expect(regiao).toHaveTextContent(/^$/);
    rerender({ pendente: "Como termino a missão do ferreiro?" });
    expect(regiao).toHaveTextContent(/^$/);
    rerender({ pendente: null, conversa });
    expect(regiao).toHaveTextContent(/^Resposta pronta\. Como termino a missão do ferreiro\?$/);
  });

  it("Nova conversa pede confirmação na própria tela (sem confirm) e limpa", () => {
    const confirmar = vi.spyOn(window, "confirm");
    const aoNovaConversa = vi.fn();
    montar({ conversa, aoNovaConversa });
    fireEvent.click(screen.getByRole("button", { name: "Nova conversa" }));
    const grupo = screen.getByRole("group", { name: /Apagar esta conversa\?/ });
    expect(grupo).toHaveTextContent("As 2 perguntas e respostas somem");
    expect(within(grupo).getByRole("button", { name: "Cancelar" })).toHaveFocus();
    fireEvent.click(within(grupo).getByRole("button", { name: "Cancelar" }));
    expect(aoNovaConversa).not.toHaveBeenCalled();
    expect(screen.queryByRole("group")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Nova conversa" }));
    fireEvent.keyDown(screen.getByRole("group"), { key: "Escape" });
    expect(screen.queryByRole("group")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Nova conversa" }));
    fireEvent.click(screen.getByRole("button", { name: "Apagar conversa" }));
    expect(aoNovaConversa).toHaveBeenCalledOnce();
    expect(confirmar).not.toHaveBeenCalled();
    confirmar.mockRestore();
  });

  it("Nova conversa só aparece com conversa e fica parada durante a pesquisa", () => {
    const { rerender } = montar({ aoNovaConversa: () => {} });
    expect(screen.queryByRole("button", { name: "Nova conversa" })).toBeNull();
    rerender({ conversa, pendente: "Outra dúvida" });
    expect(screen.getByRole("button", { name: "Nova conversa" })).toBeDisabled();
  });

  it("erro: a pergunta que falhou fica no balão e o erro no lugar da resposta", () => {
    const aoTentarDeNovo = vi.fn();
    montar({ conversa, erro: "Demorou mais que o normal para responder.", perguntaComErro: "E o troféu Mão Firme?", aoTentarDeNovo });
    const ultimo = turnos().at(-1) as HTMLElement;
    expect(ultimo).toHaveAccessibleName("Você perguntou");
    expect(ultimo).toHaveTextContent("E o troféu Mão Firme?");
    expect(screen.getByRole("alert")).toHaveTextContent("Demorou mais que o normal");
  });

  it("sem onde e sem tempo, os chips somem", () => {
    montar({ conversa: [{ id: 3, pergunta: "Sem lugar", resposta: { ...resposta, onde: null, tempo: null } }] });
    expect(screen.queryByText("Onde")).toBeNull();
    expect(screen.queryByText("Tempo")).toBeNull();
  });
});

describe("conversa: contexto para a IA e histórico da sessão", () => {
  beforeEach(() => sessionStorage.clear());

  it("cada turno vai como pergunta e resposta com os passos numerados, sem marcas, até 2.000 caracteres", () => {
    const r: RespostaEspecialista = { ...resposta, resposta: "Fale com **Brann** na forja.", passos: ["Aceite **Aço Antigo**.", "Volte à forja."] };
    expect(turnosDaConversa([{ id: 1, pergunta: "Onde fica o ferreiro?", resposta: r }])).toEqual([
      { pergunta: "Onde fica o ferreiro?", resposta: "Fale com Brann na forja.\n\nPasso a passo:\n1. Aceite Aço Antigo.\n2. Volte à forja." },
    ]);
    expect(textoDoTurno({ ...r, resposta: "x".repeat(3000) })).toHaveLength(2000);
  });

  it("guarda por jogo na ordem de chegada, até 10 turnos, e Nova conversa limpa", () => {
    const { result } = renderHook(() => useConversa("NPWR1"));
    for (let i = 1; i <= 12; i++) act(() => result.current.adicionar(`Pergunta ${i}`, resposta));
    expect(result.current.itens).toHaveLength(10);
    expect(result.current.itens[0].pergunta).toBe("Pergunta 3");
    expect(result.current.itens[9].pergunta).toBe("Pergunta 12");
    const salvo = JSON.parse(sessionStorage.getItem("rp_conversa_NPWR1") ?? "[]") as ItemConversa[];
    expect(salvo.map((i) => i.pergunta)).toEqual(result.current.itens.map((i) => i.pergunta));
    expect(sessionStorage.getItem("rp_conversa_NPWR2")).toBeNull();
    act(() => result.current.limpar());
    expect(result.current.itens).toEqual([]);
    expect(sessionStorage.getItem("rp_conversa_NPWR1")).toBeNull();
  });

  it("histórico antigo (do mais novo para o mais antigo) volta em ordem de chegada", () => {
    sessionStorage.setItem(
      "rp_conversa_NPWR1",
      JSON.stringify([
        { id: 20, pergunta: "Nova", resposta },
        { id: 10, pergunta: "Antiga", resposta },
        { id: 30, pergunta: "Lixo" },
      ]),
    );
    const { result } = renderHook(() => useConversa("NPWR1"));
    expect(result.current.itens.map((i) => i.pergunta)).toEqual(["Antiga", "Nova"]);
  });
});
