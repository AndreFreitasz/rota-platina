import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// O editor busca as opções na API; aqui elas vêm fixas (nunca a PSN de verdade).
const opcoes = vi.hoisted(() => ({
  valor: {
    avatares: [
      { url: "https://image.api.playstation.com/avatar/psn.png", rotulo: "Avatar da PSN" },
      { url: "https://image.api.playstation.com/vulcan/capa-lamina.png", rotulo: "Lâmina do Norte" },
    ],
    fundos: [
      { url: "https://image.api.playstation.com/vulcan/fundo-lamina.jpg", rotulo: "Lâmina do Norte" },
      { url: "https://image.api.playstation.com/vulcan/fundo-cidade.jpg", rotulo: "Cidade Submersa" },
    ],
    completo: true,
  },
}));

vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  buscarOpcoesPerfil: vi.fn(async () => opcoes.valor),
}));

import { reduzirMovimento } from "./movimento-reduzido";

import { CartaoPlatina } from "@/components/CartaoPlatina";
import { Celebracao } from "@/components/Celebracao";
import { EditorPerfil } from "@/components/EditorPerfil";
import { Nivel } from "@/components/Nivel";
import { buscarEu, cadastrar, conectarPsn, salvarPerfil } from "@/lib/api";
import { SessaoProvider, useSessao } from "@/lib/sessao";
import type { MetaJogo, Platina, Resumo } from "@/lib/tipos";

const metaCidade: MetaJogo = {
  jogo_id: "NPWR99997_00",
  nome: "Cidade Submersa",
  tema: "narrativa",
  cor_base: "#0c2a2a",
  cor_destaque: "#6fe0c8",
  generos: ["Aventura", "Mistério", "Terceiro"],
  capa: "https://image.api.playstation.com/vulcan/capa-cidade.png",
};

const platina: Platina = { jogo_id: "NPWR99997_00", nome: "Cidade Submersa", data: "2026-09-02T00:00:00Z", horas: 41.4, trofeus: 39, meta: metaCidade };

describe("CartaoPlatina", () => {
  it("mostra o nome do jogo e leva à celebração daquela platina", () => {
    render(<CartaoPlatina platina={platina} />);
    expect(screen.getByText("Cidade Submersa")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Cidade Submersa: ver a celebração da platina" });
    // O build usa trailingSlash; no jsdom o Link do Next tira a barra. Vale com ou sem.
    expect(link.getAttribute("href")).toMatch(/^\/platina\/?\?id=NPWR99997_00$/);
  });

  it("usa a fonte e as cores do tema do jogo", () => {
    render(<CartaoPlatina platina={platina} />);
    const link = screen.getByRole("link", { name: /Cidade Submersa/ });
    expect(link.style.getPropertyValue("--tema-fonte")).toBe("'Playfair Display', serif");
    expect(link.style.getPropertyValue("--tema-base")).toBe("#0c2a2a");
    expect(link.style.getPropertyValue("--tema-destaque")).toBe("#6fe0c8");
  });

  it("tema e cores ruins caem no padrão da marca", () => {
    const ruim = { ...platina, meta: { ...metaCidade, tema: "inexistente", cor_base: "red", cor_destaque: "#fff" } } as unknown as Platina;
    render(<CartaoPlatina platina={ruim} />);
    const link = screen.getByRole("link", { name: /Cidade Submersa/ });
    expect(link.style.getPropertyValue("--tema-base")).toBe("#141824");
    expect(link.style.getPropertyValue("--tema-destaque")).toBe("#8ec2ff");
  });

  it("codifica o id no link", () => {
    render(<CartaoPlatina platina={{ ...platina, jogo_id: "A&B=C" }} />);
    expect(screen.getByRole("link", { name: /Cidade Submersa/ }).getAttribute("href")).toMatch(/^\/platina\/?\?id=A%26B%3DC$/);
  });

  it("a mais nova ganha o selo 'Nova' e mostra as horas", () => {
    render(<CartaoPlatina platina={platina} nova />);
    expect(screen.getByText(/Nova ·/)).toHaveTextContent(/41 h/);
  });

  it("sem horas, não mostra '0 h' nem 'null'", () => {
    render(<CartaoPlatina platina={{ ...platina, horas: null, data: null }} />);
    const link = screen.getByRole("link", { name: /Cidade Submersa/ });
    expect(link).not.toHaveTextContent(/\bh\b|null|undefined|NaN/);
  });
});

describe("Celebracao", () => {
  beforeEach(() => reduzirMovimento(true));

  it("sem movimento reduzido, nasce escondida para animar (prova de que o teste abaixo mede algo)", () => {
    reduzirMovimento(false);
    const { container } = render(<Celebracao jogo="Cidade Submersa" meta={metaCidade} horas={41.4} trofeus={39} posicao={13} />);
    const bloco = screen.getByRole("heading", { level: 1, name: "Cidade Submersa" }).parentElement as HTMLElement;
    expect(Number(bloco.style.opacity)).toBeLessThan(0.1);
    expect(bloco.style.transform).toMatch(/translateY/);
    expect(container.querySelectorAll(".celebracao__faisca").length).toBeGreaterThan(0);
  });

  it("com movimento reduzido, mostra tudo de cara, sem deslocamento", () => {
    const { container } = render(<Celebracao jogo="Cidade Submersa" meta={metaCidade} horas={41.4} trofeus={39} posicao={13} conquista="13 platinas" />);
    const titulo = screen.getByRole("heading", { level: 1, name: "Cidade Submersa" });
    const bloco = titulo.parentElement as HTMLElement;
    expect(bloco.style.opacity).toBe("1");
    expect(bloco.style.transform).not.toMatch(/translate/);
    for (const item of screen.getAllByRole("listitem")) {
      expect(item.style.opacity).toBe("1");
      expect(item.style.transform).not.toMatch(/translate/);
    }
    expect(screen.getByText("Conquista desbloqueada").parentElement?.style.opacity).toBe("1");
    // Nada piscando nem atravessando a tela.
    expect(container.querySelectorAll(".celebracao__faisca")).toHaveLength(0);
    expect(container.querySelector(".celebracao__reflexo")).toBeNull();
  });

  it("mostra os números da platina", () => {
    render(<Celebracao jogo="Cidade Submersa" meta={metaCidade} horas={41.4} trofeus={39} posicao={13} />);
    const numeros = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(numeros).toEqual(["100%dos 39 troféus", "41 hjogadas", "13ªplatina sua"]);
    expect(screen.getByText("Aventura · Mistério")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver na minha estante" }).getAttribute("href")).toMatch(/^\/perfil\/?$/);
  });

  it.each([null, undefined, 0])("sem horas (%s), a linha de horas some", (horas) => {
    render(<Celebracao jogo="Cidade Submersa" meta={metaCidade} horas={horas} trofeus={39} posicao={1} />);
    expect(screen.queryByText("jogadas")).toBeNull();
    expect(screen.queryByText(/ h$/)).toBeNull();
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["100%dos 39 troféus", "1ªplatina sua"]);
  });

  it("nunca promete 'até platinar' (a PSN não informa)", () => {
    const { container } = render(<Celebracao jogo="Cidade Submersa" meta={metaCidade} horas={41} trofeus={39} posicao={1} />);
    expect(container).not.toHaveTextContent(/até platinar/i);
  });

  it("sem conquista, não mostra 'Conquista desbloqueada'", () => {
    render(<Celebracao jogo="Cidade Submersa" meta={metaCidade} trofeus={39} posicao={2} conquista={null} />);
    expect(screen.queryByText("Conquista desbloqueada")).toBeNull();
  });

  it("a imagem de fundo vem no tamanho certo e sem referrer; endereço http não vira imagem", () => {
    const { container, unmount } = render(<Celebracao jogo="Cidade Submersa" meta={metaCidade} trofeus={39} posicao={1} />);
    const img = container.querySelector("img");
    expect(img).toHaveAttribute("src", "https://image.api.playstation.com/vulcan/capa-cidade.png?w=1600");
    expect(img).toHaveAttribute("referrerpolicy", "no-referrer");
    expect(img).toHaveAttribute("alt", "");
    unmount();
    const semArte = render(<Celebracao jogo="Cidade Submersa" meta={{ ...metaCidade, capa: "http://exemplo.com/x.png" }} trofeus={39} posicao={1} />);
    expect(semArte.container.querySelector("img")).toBeNull();
  });
});

describe("Nivel", () => {
  const base: Resumo = {
    xp: 4215, nivel: 9, faixa: "Pedra bruta", xp_nivel: 3840, xp_proximo: 4860, platinas: 13, jogos: 113, trofeus: 812,
    quase_la: [], proxima_conquista: { titulo: "25 platinas", meta: 25, atual: 13 },
  };

  it("o progressbar diz quanto da faixa do nível já foi", () => {
    render(<Nivel resumo={base} />);
    const barra = screen.getByRole("progressbar", { name: "Progresso até o nível 10" });
    // (4215 − 3840) / (4860 − 3840) = 36,8%
    expect(barra).toHaveAttribute("aria-valuenow", "37");
    expect(barra).toHaveAttribute("aria-valuemin", "0");
    expect(barra).toHaveAttribute("aria-valuemax", "100");
    expect(screen.getByText("645 XP")).toBeInTheDocument();
    expect(screen.getByText(/Nível 9 · Pedra bruta/)).toBeInTheDocument();
  });

  it.each([
    [3840, "0"],
    [4860, "100"],
    [3000, "0"],
    [9999, "100"],
  ])("com %i XP, aria-valuenow = %s (sempre entre 0 e 100)", (xp, esperado) => {
    render(<Nivel resumo={{ ...base, xp }} />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", esperado);
  });

  it("faixa de XP vazia não vira NaN", () => {
    render(<Nivel resumo={{ ...base, xp: 100, xp_nivel: 100, xp_proximo: 100 }} />);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toMatch(/^\d+$/);
  });

  it("mostra a próxima conquista só fora do modo compacto", () => {
    const { unmount } = render(<Nivel resumo={base} />);
    expect(screen.getByText("25 platinas")).toBeInTheDocument();
    unmount();
    render(<Nivel resumo={base} compacto />);
    expect(screen.queryByText("25 platinas")).toBeNull();
  });
});

// Como na página do Perfil: o editor só abre com a sessão carregada.
function ComSessao({ children }: { children: React.ReactNode }) {
  const { usuario } = useSessao();
  return usuario ? <>{children}</> : null;
}

describe("EditorPerfil", () => {
  beforeEach(async () => {
    localStorage.clear();
    await cadastrar({ nome: "Ana", email: "ana@exemplo.com", senha: "12345678" });
    await conectarPsn("AnaJoga");
  });

  function montar(aoFechar = vi.fn()) {
    render(
      <SessaoProvider>
        <ComSessao>
          <EditorPerfil aoFechar={aoFechar} />
        </ComSessao>
      </SessaoProvider>,
    );
    return aoFechar;
  }

  it("sem escolha salva, as iniciais e o fundo padrão vêm marcados", async () => {
    montar();
    const fotos = await screen.findByRole("radiogroup", { name: "Foto do perfil" });
    expect(within(fotos).getByRole("radio", { name: "Suas iniciais" })).toHaveAttribute("aria-checked", "true");
    expect(within(fotos).getByRole("radio", { name: "Avatar da PSN" })).toHaveAttribute("aria-checked", "false");
    const fundos = screen.getByRole("radiogroup", { name: "Fundo do perfil" });
    expect(within(fundos).getByRole("radio", { name: "Fundo padrão" })).toHaveAttribute("aria-checked", "true");
  });

  it("os radios marcam a opção escolhida (uma por grupo) e o perfil salvo guarda a escolha", async () => {
    const aoFechar = montar();
    const fotos = await screen.findByRole("radiogroup", { name: "Foto do perfil" });
    fireEvent.click(within(fotos).getByRole("radio", { name: "Avatar da PSN" }));
    expect(within(fotos).getByRole("radio", { name: "Avatar da PSN" })).toHaveAttribute("aria-checked", "true");
    expect(within(fotos).getAllByRole("radio", { checked: true })).toHaveLength(1);

    const fundos = screen.getByRole("radiogroup", { name: "Fundo do perfil" });
    fireEvent.click(within(fundos).getByRole("radio", { name: "Cidade Submersa" }));
    expect(within(fundos).getByRole("radio", { name: "Cidade Submersa" })).toHaveAttribute("aria-checked", "true");
    expect(within(fundos).getByRole("radio", { name: "Fundo padrão" })).toHaveAttribute("aria-checked", "false");
    // Escolher o fundo não mexe na foto.
    expect(within(fotos).getByRole("radio", { name: "Avatar da PSN" })).toHaveAttribute("aria-checked", "true");

    fireEvent.change(screen.getByLabelText("Bio"), { target: { value: "  Caçadora de platinas  " } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Salvar perfil" }));
    });
    await waitFor(() => expect(aoFechar).toHaveBeenCalled());
    expect(await buscarEu()).toMatchObject({
      avatar_url: "https://image.api.playstation.com/avatar/psn.png",
      fundo_url: "https://image.api.playstation.com/vulcan/fundo-cidade.jpg",
      bio: "Caçadora de platinas",
    });
  });

  it("abre com a foto e o fundo já salvos marcados", async () => {
    await salvarPerfil({ avatar_url: "https://image.api.playstation.com/vulcan/capa-lamina.png", fundo_url: "https://image.api.playstation.com/vulcan/fundo-lamina.jpg" });
    montar();
    const fotos = await screen.findByRole("radiogroup", { name: "Foto do perfil" });
    expect(within(fotos).getByRole("radio", { name: "Lâmina do Norte" })).toHaveAttribute("aria-checked", "true");
    expect(within(fotos).getByRole("radio", { name: "Suas iniciais" })).toHaveAttribute("aria-checked", "false");
    const fundos = screen.getByRole("radiogroup", { name: "Fundo do perfil" });
    expect(within(fundos).getByRole("radio", { name: "Lâmina do Norte" })).toHaveAttribute("aria-checked", "true");
  });

  it("Cancelar fecha sem salvar", async () => {
    const aoFechar = montar();
    const fotos = await screen.findByRole("radiogroup", { name: "Foto do perfil" });
    fireEvent.click(within(fotos).getByRole("radio", { name: "Avatar da PSN" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(aoFechar).toHaveBeenCalled();
    expect((await buscarEu())?.avatar_url ?? null).toBeNull();
  });

  it("a bio conta os caracteres e para em 160", async () => {
    montar();
    const bio = await screen.findByLabelText("Bio");
    expect(bio).toHaveAttribute("maxLength", "160");
    fireEvent.change(bio, { target: { value: "Oi" } });
    expect(screen.getByText("2 de 160")).toBeInTheDocument();
  });

  // Padrão de grupo de opções (WAI-ARIA) e critério do PRD: setas movem a escolha dentro do grupo,
  // e só a opção marcada fica na ordem do Tab.
  it("teclado: seta para a direita passa para a próxima foto", async () => {
    montar();
    const fotos = await screen.findByRole("radiogroup", { name: "Foto do perfil" });
    const iniciais = within(fotos).getByRole("radio", { name: "Suas iniciais" });
    iniciais.focus();
    fireEvent.keyDown(iniciais, { key: "ArrowRight" });
    expect(within(fotos).getByRole("radio", { name: "Avatar da PSN" })).toHaveAttribute("aria-checked", "true");
    expect(within(fotos).getByRole("radio", { name: "Avatar da PSN" })).toHaveFocus();
  });
});
