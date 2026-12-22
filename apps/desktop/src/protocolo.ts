import path from "node:path";

const TIPOS: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
};

export function tipoDoArquivo(arquivo: string): string {
  return TIPOS[path.extname(arquivo).toLowerCase()] ?? "application/octet-stream";
}

// Converte app://rota-platina/<caminho> num arquivo dentro da pasta do build.
// Devolve null para qualquer tentativa de sair da pasta (../, barras codificadas, outro host).
export function arquivoDaUrl(url: string, raiz: string, host: string): string | null {
  let alvo: URL;
  try {
    alvo = new URL(url);
  } catch {
    return null;
  }
  if (alvo.host !== host) return null;
  let relativo: string;
  try {
    relativo = decodeURIComponent(alvo.pathname);
  } catch {
    return null;
  }
  if (relativo.includes("\0") || relativo.includes("\\")) return null;
  if (relativo.endsWith("/")) relativo += "index.html";
  if (!path.extname(relativo)) relativo += "/index.html";
  const raizNormal = path.resolve(raiz);
  const arquivo = path.resolve(raizNormal, "." + relativo);
  if (arquivo !== raizNormal && !arquivo.startsWith(raizNormal + path.sep)) return null;
  return arquivo;
}

export function politicaDeConteudo(apiOrigem: string): string {
  return [
    "default-src 'self'",
    // O Next exportado usa scripts e estilos embutidos na página.
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://image.api.playstation.com https://*.playstation.net https://i.ytimg.com",
    "font-src 'self' data:",
    `connect-src 'self' ${apiOrigem}`,
    "media-src 'self'",
    "object-src 'none'",
    "frame-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}
