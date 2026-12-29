"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { useSessao } from "@/lib/sessao";

import { MarcaRota } from "./Logo";
import { Navegacao } from "./Navegacao";

const PUBLICAS = ["/entrar", "/cadastro"];
const CONECTAR = "/conectar-psn";
const CHAVE_VOLTAR = "rp_voltar";

const normalizar = (caminho: string) => caminho.replace(/\/+$/, "") || "/";

function guardarDestino() {
  try {
    sessionStorage.setItem(CHAVE_VOLTAR, location.pathname + location.search);
  } catch {}
}

function destinoGuardado(): string {
  try {
    const salvo = sessionStorage.getItem(CHAVE_VOLTAR);
    sessionStorage.removeItem(CHAVE_VOLTAR);
    // Só caminhos internos: nunca redirecionar para fora do app.
    if (salvo && salvo.startsWith("/") && !salvo.startsWith("//")) return salvo;
  } catch {}
  return "/";
}

// Decide o que cada pessoa pode ver: sem conta, só Entrar e Criar conta; sem ID da PSN, só Conectar PSN.
export function Guarda({ children }: { children: React.ReactNode }) {
  const { carregando, usuario } = useSessao();
  const rota = normalizar(usePathname() ?? "/");
  const router = useRouter();
  const publica = PUBLICAS.includes(rota);

  let destino: string | null = null;
  if (!carregando) {
    if (!usuario) destino = publica ? null : "/entrar/";
    else if (!usuario.psn_online_id) destino = rota === CONECTAR ? null : "/conectar-psn/";
    else if (publica) destino = "volta";
  }

  useEffect(() => {
    if (!destino) return;
    if (destino === "/entrar/" && rota !== "/") guardarDestino();
    router.replace(destino === "volta" ? destinoGuardado() : destino);
  }, [destino, rota, router]);

  if (carregando || destino) {
    return (
      <div className="abertura" aria-busy="true" aria-label="Carregando">
        <MarcaRota tamanho={44} />
      </div>
    );
  }

  if (publica || rota === CONECTAR) return <main className="acesso-casca">{children}</main>;

  return (
    <div className="casca" data-pagina={rota.split("/")[1] || "inicio"}>
      <Navegacao />
      <main className="conteudo">{children}</main>
    </div>
  );
}
