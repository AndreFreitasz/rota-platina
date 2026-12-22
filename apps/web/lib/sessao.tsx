"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import * as api from "./api";
import type { Usuario } from "./tipos";

interface Sessao {
  carregando: boolean;
  usuario: Usuario | null;
  entrar: (dados: { email: string; senha: string }) => Promise<Usuario>;
  cadastrar: (dados: { nome: string; email: string; senha: string }) => Promise<Usuario>;
  conectarPsn: (onlineId: string) => Promise<Usuario>;
  salvarPerfil: (dados: { avatar_url?: string | null; fundo_url?: string | null; bio?: string | null }) => Promise<Usuario>;
  sair: () => Promise<void>;
  excluirConta: (senha: string) => Promise<void>;
}

const Contexto = createContext<Sessao | null>(null);

export function SessaoProvider({ children }: { children: React.ReactNode }) {
  const [carregando, setCarregando] = useState(true);
  const [usuario, setUsuario] = useState<Usuario | null>(null);

  useEffect(() => {
    api
      .buscarEu()
      .then(setUsuario)
      .catch(() => setUsuario(null))
      .finally(() => setCarregando(false));
    const expirou = () => setUsuario(null);
    window.addEventListener(api.EVENTO_SESSAO_EXPIRADA, expirou);
    return () => window.removeEventListener(api.EVENTO_SESSAO_EXPIRADA, expirou);
  }, []);

  const comUsuario = useCallback(
    <A,>(acao: (a: A) => Promise<Usuario>) =>
      async (a: A) => {
        const u = await acao(a);
        setUsuario(u);
        return u;
      },
    [],
  );

  const valor = useMemo<Sessao>(
    () => ({
      carregando,
      usuario,
      entrar: comUsuario(api.entrar),
      cadastrar: comUsuario(api.cadastrar),
      conectarPsn: comUsuario(api.conectarPsn),
      salvarPerfil: comUsuario(api.salvarPerfil),
      sair: async () => {
        await api.sair();
        setUsuario(null);
      },
      excluirConta: async (senha: string) => {
        await api.excluirConta(senha);
        setUsuario(null);
      },
    }),
    [carregando, usuario, comUsuario],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSessao(): Sessao {
  const sessao = useContext(Contexto);
  if (!sessao) throw new Error("useSessao precisa estar dentro de SessaoProvider");
  return sessao;
}

// Primeiro nome, para saudações.
export function primeiroNome(usuario: Usuario | null): string {
  return usuario?.nome.trim().split(/\s+/)[0] ?? "";
}
