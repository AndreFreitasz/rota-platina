import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Emblema } from "@/components/Emblema";

describe("Emblema", () => {
  it.each([
    ["bronze", "Troféu de bronze"],
    ["prata", "Troféu de prata"],
    ["ouro", "Troféu de ouro"],
    ["platina", "Troféu de platina"],
  ] as const)("anuncia o nível %s para leitores de tela", (nivel, rotulo) => {
    render(<Emblema nivel={nivel} />);
    expect(screen.getByRole("img", { name: rotulo })).toBeInTheDocument();
  });

  it("cada nível tem uma forma diferente", () => {
    const formas = (["bronze", "prata", "ouro", "platina"] as const).map((nivel) => {
      const { container } = render(<Emblema nivel={nivel} />);
      return container.querySelector("polygon")?.getAttribute("points");
    });
    expect(new Set(formas).size).toBe(4);
  });

  it("some para leitores de tela quando é decorativo", () => {
    const { container } = render(<Emblema nivel="platina" decorativo />);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});
