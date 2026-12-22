"use client";

import { useState } from "react";

import type { Fonte, Video } from "@/lib/tipos";

import { Icone } from "./Icones";

const ID_YOUTUBE = /^[A-Za-z0-9_-]{11}$/;

// Só links https vão para a tela, sem usuário nem senha embutidos (nada de http:, javascript:, data:),
// mesmo que a API já filtre.
export function linkSeguro(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || u.username || u.password) return null;
    return u.toString();
  } catch {
    return null;
  }
}

function dominio(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

// O link do vídeo sai sempre do ID (11 caracteres), nunca da URL recebida.
function linkDoVideo(video: Video): string | null {
  return ID_YOUTUBE.test(video.youtube_id) ? `https://www.youtube.com/watch?v=${video.youtube_id}` : null;
}

export function CartaoVideo({ video }: { video: Video }) {
  const [semMiniatura, setSemMiniatura] = useState(false);
  const href = linkDoVideo(video);
  if (!href) return null;
  const miniatura = semMiniatura ? null : `https://i.ytimg.com/vi/${video.youtube_id}/mqdefault.jpg`;
  return (
    <article className="video">
      <span className="video__miniatura">
        {miniatura && (
          // eslint-disable-next-line @next/next/no-img-element -- export estático, sem otimizador de imagens
          <img src={miniatura} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setSemMiniatura(true)} />
        )}
        <span className="video__play" aria-hidden="true">
          <Icone nome="play" tamanho={28} />
        </span>
      </span>
      <div className="video__texto">
        <h4 className="video__titulo">{video.titulo}</h4>
        {/* O link cobre o cartão inteiro (::after), então é um alvo de toque só. */}
        <a className="video__link" href={href} target="_blank" rel="noopener noreferrer" aria-label={`Assistir no YouTube: ${video.titulo} (abre em nova aba)`}>
          Assistir no YouTube
          <Icone nome="externo" tamanho={15} />
        </a>
      </div>
    </article>
  );
}

export function temReferencias(fontes: Fonte[], videos: Video[]): boolean {
  return fontes.some((f) => linkSeguro(f.url)) || videos.some((v) => linkDoVideo(v));
}

export function ListaVideos({ videos, titulo = "Vídeos" }: { videos: Video[]; titulo?: string }) {
  const validos = videos.filter((v) => linkDoVideo(v));
  if (validos.length === 0) return null;
  return (
    <div className="referencias__grupo">
      <h4 className="referencias__titulo">
        <Icone nome="play" tamanho={16} />
        {titulo}
      </h4>
      <ul className="videos">
        {validos.map((v) => (
          <li key={v.youtube_id}>
            <CartaoVideo video={v} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ListaFontes({ fontes, titulo = "Fontes" }: { fontes: Fonte[]; titulo?: string }) {
  const validas = fontes.map((f) => ({ ...f, href: linkSeguro(f.url) })).filter((f): f is Fonte & { href: string } => f.href !== null);
  if (validas.length === 0) return null;
  return (
    <div className="referencias__grupo">
      <h4 className="referencias__titulo">
        <Icone nome="link" tamanho={16} />
        {titulo}
      </h4>
      <ul className="fontes">
        {validas.map((f) => (
          <li key={f.href}>
            <a className="fonte" href={f.href} target="_blank" rel="noopener noreferrer">
              <span className="fonte__texto">
                <span className="fonte__titulo">{f.titulo}</span>
                <span className="fonte__dominio">{dominio(f.href)}</span>
              </span>
              <Icone nome="externo" tamanho={16} />
              <span className="sr-only">(abre em nova aba)</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
