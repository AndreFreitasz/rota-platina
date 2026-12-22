import { beforeEach, describe, expect, it } from "vitest";

import { marcarCelebrada, platinasNovas } from "@/lib/celebradas";

describe("platinas já celebradas neste aparelho", () => {
  beforeEach(() => localStorage.clear());

  it("no primeiro acesso, marca tudo como visto e não celebra nada", () => {
    expect(platinasNovas(["NPWR00001_00", "NPWR00002_00"])).toEqual([]);
    // Na visita seguinte, as mesmas continuam sem celebração.
    expect(platinasNovas(["NPWR00001_00", "NPWR00002_00"])).toEqual([]);
  });

  it("depois do primeiro acesso, devolve só as novas", () => {
    platinasNovas(["NPWR00001_00"]);
    expect(platinasNovas(["NPWR00001_00", "NPWR00002_00", "NPWR00003_00"])).toEqual(["NPWR00002_00", "NPWR00003_00"]);
  });

  it("primeiro acesso sem nenhuma platina: a primeira platina depois disso é nova", () => {
    expect(platinasNovas([])).toEqual([]);
    expect(platinasNovas(["NPWR00001_00"])).toEqual(["NPWR00001_00"]);
  });

  it("uma platina celebrada deixa de ser nova", () => {
    platinasNovas(["NPWR00001_00"]);
    expect(platinasNovas(["NPWR00001_00", "NPWR00002_00"])).toEqual(["NPWR00002_00"]);
    marcarCelebrada("NPWR00002_00");
    expect(platinasNovas(["NPWR00001_00", "NPWR00002_00"])).toEqual([]);
  });

  it("marcar a mesma platina duas vezes não duplica nem quebra", () => {
    platinasNovas([]);
    marcarCelebrada("NPWR00002_00");
    marcarCelebrada("NPWR00002_00");
    expect(platinasNovas(["NPWR00002_00", "NPWR00003_00"])).toEqual(["NPWR00003_00"]);
  });

  it("armazenamento corrompido conta como primeiro acesso (não celebra tudo de uma vez)", () => {
    localStorage.setItem("rp_celebradas", "{quebrado");
    expect(platinasNovas(["NPWR00001_00", "NPWR00002_00"])).toEqual([]);
    expect(platinasNovas(["NPWR00001_00", "NPWR00002_00", "NPWR00003_00"])).toEqual(["NPWR00003_00"]);
  });

  // Aparelho novo: a pessoa abre a celebração pela estante (ou por um link) antes de passar pelo Início.
  // As platinas antigas não podem virar "Platina nova" no Início depois disso (PRD, bloco 5).
  it("abrir uma celebração antes do primeiro Início não transforma as platinas antigas em novas", () => {
    marcarCelebrada("NPWR00002_00");
    expect(platinasNovas(["NPWR00001_00", "NPWR00002_00", "NPWR00003_00"])).toEqual([]);
  });
});
