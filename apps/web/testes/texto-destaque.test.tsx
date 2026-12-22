import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { semMarcas, TextoDestaque } from "@/components/TextoDestaque";

describe("TextoDestaque", () => {
  it("transforma **negrito** em destaque e mantém o resto como texto", () => {
    const { container } = render(<TextoDestaque texto="Vá até **Key Lento** e fale com **Kenton**." />);
    expect([...container.querySelectorAll("strong")].map((s) => s.textContent)).toEqual(["Key Lento", "Kenton"]);
    expect(container.textContent).toBe("Vá até Key Lento e fale com Kenton.");
  });

  it("marca sem par não vira destaque e HTML continua texto", () => {
    const { container } = render(<TextoDestaque texto="<b>oi</b> **sem fim" />);
    expect(container.querySelector("strong")).toBeNull();
    expect(container.querySelector("b")).toBeNull();
    expect(container.textContent).toBe("<b>oi</b> sem fim");
  });

  it("semMarcas tira as marcas para a leitura em voz alta", () => {
    expect(semMarcas("Fale com **Brann**")).toBe("Fale com Brann");
  });
});
