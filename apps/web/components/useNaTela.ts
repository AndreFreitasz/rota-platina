"use client";

import { useEffect, useRef, useState } from "react";

// Peças abaixo da dobra (medalhas, nível PSN, ranking de horas) só animam quando aparecem na tela,
// uma vez. Conta como vista quando a borda de cima passa da faixa de baixo da tela (sem limiar de
// área: peça mais alta que a tela também dispara). Sem IntersectionObserver, conta como vista na
// hora, para nada ficar escondido.
export function useNaTela<T extends Element>() {
  const ref = useRef<T>(null);
  const [vista, setVista] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (vista || !el) return;
    if (typeof IntersectionObserver === "undefined") {
      setVista(true);
      return;
    }
    const observador = new IntersectionObserver(
      (entradas) => {
        if (!entradas.some((e) => e.isIntersecting)) return;
        setVista(true);
        observador.disconnect();
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    observador.observe(el);
    return () => observador.disconnect();
  }, [vista]);
  return [ref, vista] as const;
}
