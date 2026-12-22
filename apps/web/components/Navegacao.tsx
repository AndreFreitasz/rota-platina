"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Logo } from "./Logo";

const itens = [
  { href: "/", rotulo: "Início", icone: <path d="M3 11l9-7 9 7v9H15v-6H9v6H3z" /> },
  {
    href: "/jogo/",
    rotulo: "Guia",
    icone: (
      <>
        <path d="M4 20L18 6" />
        <circle cx="4" cy="20" r="1.6" />
        <circle cx="11" cy="13" r="1.6" />
        <path d="M19 2l3 3-3 3-3-3z" />
      </>
    ),
  },
  {
    href: "/buscar/",
    rotulo: "Buscar",
    icone: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-3.5-3.5" />
      </>
    ),
  },
  {
    href: "/perfil/",
    rotulo: "Perfil",
    icone: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
      </>
    ),
  },
];

// No celular vira a barra de baixo; no computador, a barra lateral.
export function Navegacao() {
  const caminho = usePathname();
  return (
    <nav className="nav" aria-label="Navegação principal">
      <span className="nav__logo">
        <Logo />
      </span>
      {itens.map((item) => {
        const ativo = item.href === "/" ? caminho === "/" : caminho.startsWith(item.href);
        return (
          <Link key={item.href} href={item.href} className="nav__item" aria-current={ativo ? "page" : undefined}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {item.icone}
            </svg>
            {item.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
