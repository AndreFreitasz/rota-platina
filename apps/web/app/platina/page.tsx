"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { Celebracao } from "@/components/Celebracao";
import { buscarPlatinas } from "@/lib/api";
import { marcarCelebrada } from "@/lib/celebradas";
import { imagemPSN } from "@/lib/temas";
import type { Platina } from "@/lib/tipos";

const MARCOS = [1, 10, 25, 50, 100, 250, 500];

function conquistaDa(posicao: number): string | null {
  if (!MARCOS.includes(posicao)) return null;
  return posicao === 1 ? "Primeira platina" : `${posicao} platinas`;
}

// A celebração existe só para jogos que o jogador já platinou.
function CelebracaoDoJogo() {
  const id = useSearchParams().get("id");
  const router = useRouter();
  useEffect(() => {
    if (!id) router.replace("/perfil/");
  }, [id, router]);
  const [lista, setLista] = useState<Platina[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    buscarPlatinas()
      .then((r) => setLista(r.platinas))
      .catch((e: Error) => setErro(e.message));
  }, []);

  const ordem = [...(lista ?? [])].sort((a, b) => (a.data ?? "").localeCompare(b.data ?? ""));
  const indice = ordem.findIndex((p) => p.jogo_id === id);
  const platina = indice >= 0 ? ordem[indice] : null;

  useEffect(() => {
    if (platina) marcarCelebrada(platina.jogo_id);
  }, [platina]);

  // A sequência só começa com a arte do jogo pronta (espera no máximo 800 ms), para ela não surgir no meio.
  const [pronta, setPronta] = useState(false);
  const arte = platina ? imagemPSN(platina.meta.fundo ?? platina.meta.capa, 1600) : null;
  useEffect(() => {
    if (!platina) return;
    if (!arte) {
      setPronta(true);
      return;
    }
    const img = new Image();
    img.referrerPolicy = "no-referrer";
    img.src = arte;
    const limite = setTimeout(() => setPronta(true), 800);
    img
      .decode()
      .catch(() => undefined)
      .finally(() => {
        clearTimeout(limite);
        setPronta(true);
      });
    return () => clearTimeout(limite);
  }, [platina, arte]);

  if (erro) return <p className="aviso" role="alert">{erro}</p>;
  if (!lista || (platina && !pronta)) return <div className="cartao cartao--carregando" aria-busy="true" aria-label="Preparando a celebração" />;
  if (!platina) {
    return (
      <div className="cartao vazio">
        <h2>Essa celebração ainda não é sua</h2>
        <p className="discreto">Ela aparece quando você conquista a platina do jogo. Escolha uma da sua estante.</p>
        <Link href="/perfil/" className="botao">Ver minha estante</Link>
      </div>
    );
  }
  return (
    <Celebracao
      key={platina.jogo_id}
      jogo={platina.nome}
      meta={platina.meta}
      horas={platina.horas}
      trofeus={platina.trofeus}
      posicao={indice + 1}
      conquista={conquistaDa(indice + 1)}
    />
  );
}

export default function PaginaPlatina() {
  return (
    <Suspense>
      <CelebracaoDoJogo />
    </Suspense>
  );
}
