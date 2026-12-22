import { describe, expect, it } from "vitest";

import { erroEmail, erroNome, erroOnlineId, erroSenhaNova } from "@/lib/formulario";

describe("validações dos formulários", () => {
  it("e-mail", () => {
    expect(erroEmail("")).toBe("Digite seu e-mail.");
    expect(erroEmail("ana")).toMatch(/nome@exemplo.com/);
    expect(erroEmail(" ana@exemplo.com ")).toBeNull();
  });

  it("senha nova", () => {
    expect(erroSenhaNova("1234567")).toBe("Use pelo menos 8 caracteres.");
    expect(erroSenhaNova("12345678")).toBeNull();
    expect(erroSenhaNova("x".repeat(129))).toBe("Use no máximo 128 caracteres.");
  });

  it("nome", () => {
    expect(erroNome("   ")).toBe("Diga como quer ser chamado.");
    expect(erroNome("x".repeat(41))).toBe("Use no máximo 40 caracteres.");
    expect(erroNome("André")).toBeNull();
  });

  it("ID online da PSN segue a regra da Sony", () => {
    for (const ruim of ["", "ab", "1Comeca", "tem espaco", "<script>", "x".repeat(17)]) expect(erroOnlineId(ruim)).not.toBeNull();
    for (const boa of ["AndreFreitasz", "a_b-c", "Abc"]) expect(erroOnlineId(boa)).toBeNull();
  });
});
