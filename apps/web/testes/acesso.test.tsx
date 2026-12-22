import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const navegacao = vi.hoisted(() => ({ caminho: "/", replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  usePathname: () => navegacao.caminho,
  useRouter: () => ({ replace: navegacao.replace, push: navegacao.replace }),
  useSearchParams: () => new URLSearchParams(),
}));

import { Guarda } from "@/components/Guarda";
import Cadastro from "@/app/cadastro/page";
import Entrar from "@/app/entrar/page";
import { cadastrar, conectarPsn } from "@/lib/api";
import { SessaoProvider } from "@/lib/sessao";

function montar(caminho: string, conteudo: React.ReactNode) {
  navegacao.caminho = caminho;
  return render(
    <SessaoProvider>
      <Guarda>{conteudo}</Guarda>
    </SessaoProvider>,
  );
}

describe("guarda de rotas", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    navegacao.replace.mockClear();
  });

  it("sem conta, o guia não aparece e vai para Entrar", async () => {
    montar("/jogo/", <p>Conteúdo do guia</p>);
    await waitFor(() => expect(navegacao.replace).toHaveBeenCalledWith("/entrar/"));
    expect(screen.queryByText("Conteúdo do guia")).toBeNull();
  });

  it("com conta e sem PSN, vai para Conectar PSN", async () => {
    await cadastrar({ nome: "Ana", email: "ana@exemplo.com", senha: "12345678" });
    montar("/", <p>Início</p>);
    await waitFor(() => expect(navegacao.replace).toHaveBeenCalledWith("/conectar-psn/"));
    expect(screen.queryByText("Início")).toBeNull();
  });

  it("com conta e PSN, mostra a página", async () => {
    await cadastrar({ nome: "Ana", email: "ana@exemplo.com", senha: "12345678" });
    await conectarPsn("AnaJoga");
    montar("/", <p>Início liberado</p>);
    expect(await screen.findByText("Início liberado")).toBeTruthy();
    expect(navegacao.replace).not.toHaveBeenCalled();
  });

  it("logado, Entrar leva de volta para o app", async () => {
    await cadastrar({ nome: "Ana", email: "ana@exemplo.com", senha: "12345678" });
    await conectarPsn("AnaJoga");
    montar("/entrar/", <p>Formulário</p>);
    await waitFor(() => expect(navegacao.replace).toHaveBeenCalledWith("/"));
  });
});

describe("telas de acesso", () => {
  beforeEach(() => {
    localStorage.clear();
    navegacao.replace.mockClear();
  });

  it("Entrar valida antes de enviar", async () => {
    montar("/entrar/", <Entrar />);
    const botao = await screen.findByRole("button", { name: "Entrar" });
    fireEvent.click(botao);
    expect(await screen.findByText("Digite seu e-mail.")).toBeTruthy();
    expect(screen.getByLabelText("E-mail")).toHaveAttribute("aria-invalid", "true");
  });

  it("Criar conta pede senha de 8 caracteres e cria a conta", async () => {
    montar("/cadastro/", <Cadastro />);
    fireEvent.change(await screen.findByLabelText("Como quer ser chamado"), { target: { value: "Ana" } });
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "ana@exemplo.com" } });
    fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "123" } });
    fireEvent.click(screen.getByRole("button", { name: "Criar conta" }));
    expect(await screen.findByText("Use pelo menos 8 caracteres.")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "12345678" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Criar conta" }));
    });
    await waitFor(() => expect(navegacao.replace).toHaveBeenCalledWith("/conectar-psn/"));
  });

  it("o botão Mostrar revela a senha", async () => {
    montar("/entrar/", <Entrar />);
    const senha = await screen.findByLabelText("Senha");
    expect(senha).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: "Mostrar" }));
    expect(senha).toHaveAttribute("type", "text");
  });
});
