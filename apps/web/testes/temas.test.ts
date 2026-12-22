import { describe, expect, it } from "vitest";

import { estiloDoTema, imagemPSN } from "@/lib/temas";
import type { Tema } from "@/lib/tipos";

type Variaveis = Record<string, string | number>;
const vars = (estilo: object) => estilo as Variaveis;

const PADRAO = {
  "--tema-fonte": "var(--fonte-titulo)",
  "--tema-caixa": "none",
  "--tema-base": "#141824",
  "--tema-destaque": "#8ec2ff",
};

describe("estiloDoTema", () => {
  it("sem tema e sem cores, usa o padrão da marca", () => {
    expect(vars(estiloDoTema())).toMatchObject(PADRAO);
    expect(vars(estiloDoTema(null, null, null))).toMatchObject(PADRAO);
    expect(vars(estiloDoTema(undefined, undefined, undefined))).toMatchObject(PADRAO);
  });

  it("tema desconhecido cai na fonte padrão", () => {
    for (const ruim of ["inexistente", "", "PADRAO", "Fantasia"]) {
      expect(vars(estiloDoTema(ruim as Tema))["--tema-fonte"], ruim).toBe("var(--fonte-titulo)");
    }
  });

  it("nomes herdados de objeto (constructor, toString, __proto__) também caem no padrão", () => {
    for (const ruim of ["constructor", "toString", "__proto__", "hasOwnProperty"]) {
      const estilo = vars(estiloDoTema(ruim as Tema));
      expect(estilo["--tema-fonte"], ruim).toBe("var(--fonte-titulo)");
      expect(estilo["--tema-escala"], ruim).toBe(1);
    }
  });

  it("cor inválida cai na cor padrão (só #rrggbb passa)", () => {
    const ruins = ["#fff", "#12345", "#1234567", "#12345g", "red", "rgb(0,0,0)", " #123456", "#123456;background:url(x)", "javascript:alert(1)", ""];
    for (const cor of ruins) {
      const estilo = vars(estiloDoTema("acao", cor, cor));
      expect(estilo["--tema-base"], cor).toBe("#141824");
      expect(estilo["--tema-destaque"], cor).toBe("#8ec2ff");
    }
  });

  it("tema e cores válidos viram as variáveis do jogo", () => {
    const estilo = vars(estiloDoTema("retro", "#22143A", "#c59bff"));
    expect(estilo["--tema-fonte"]).toBe("'Press Start 2P', monospace");
    expect(estilo["--tema-base"]).toBe("#22143A");
    expect(estilo["--tema-destaque"]).toBe("#c59bff");
    expect(vars(estiloDoTema("esporte"))["--tema-caixa"]).toBe("uppercase");
  });

  it("cada tema do catálogo tem uma fonte própria (nenhuma fonte de fora do app)", () => {
    const temas: Tema[] = ["padrao", "terror", "fantasia", "acao", "esporte", "ludico", "retro", "narrativa"];
    const fontes = temas.map((t) => String(vars(estiloDoTema(t))["--tema-fonte"]));
    expect(new Set(fontes).size).toBe(temas.length);
    for (const f of fontes) expect(f).not.toMatch(/https?:|url\(/);
  });
});

describe("imagemPSN", () => {
  it("sem endereço, devolve null", () => {
    expect(imagemPSN(null)).toBeNull();
    expect(imagemPSN(undefined)).toBeNull();
    expect(imagemPSN("")).toBeNull();
  });

  it("recusa http e endereços que não são https", () => {
    expect(imagemPSN("http://image.api.playstation.com/vulcan/ap/rnd/capa.png")).toBeNull();
    expect(imagemPSN("javascript:alert(1)")).toBeNull();
    expect(imagemPSN("data:image/png;base64,iVBORw0KGgo=")).toBeNull();
    expect(imagemPSN("ftp://image.api.playstation.com/vulcan/x.png")).toBeNull();
  });

  it("recusa URL inválida sem quebrar", () => {
    for (const ruim of ["não é url", "//image.api.playstation.com/vulcan/x.png", "https://", "/vulcan/x.png"]) {
      expect(imagemPSN(ruim), ruim).toBeNull();
    }
  });

  it("põe ?w= só nas artes da loja (/vulcan/ em image.api.playstation.com)", () => {
    expect(imagemPSN("https://image.api.playstation.com/vulcan/ap/rnd/capa.png")).toBe("https://image.api.playstation.com/vulcan/ap/rnd/capa.png?w=480");
    expect(imagemPSN("https://image.api.playstation.com/vulcan/ap/rnd/capa.png", 1600)).toBe("https://image.api.playstation.com/vulcan/ap/rnd/capa.png?w=1600");
  });

  it("não mexe em ícones de troféu, em psnobj nem em endereços que já têm parâmetros", () => {
    const iguais = [
      "https://image.api.playstation.com/trophy/np/NPWR99999_00/icone.png",
      "https://psnobj.prod.dl.playstation.net/psnobj/NPWR99999_00/vulcan/x.png",
      "https://image.api.playstation.com/vulcan/ap/rnd/capa.png?w=100",
    ];
    for (const url of iguais) expect(imagemPSN(url), url).toBe(url);
  });

  it("recusa imagens fora dos domínios da PlayStation (mesmo parecidos)", () => {
    for (const ruim of [
      "https://exemplo.com/vulcan/x.png",
      "https://image.api.playstation.com.exemplo.com/vulcan/x.png",
      "https://playstation.net.exemplo.com/x.png",
      "https://usuario:senha@image.api.playstation.com/vulcan/x.png",
      "https://image.api.playstation.com:8443/vulcan/x.png",
    ]) {
      expect(imagemPSN(ruim), ruim).toBeNull();
    }
  });
});
