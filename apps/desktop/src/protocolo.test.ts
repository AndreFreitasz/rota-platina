import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";

import { arquivoDaUrl, politicaDeConteudo, tipoDoArquivo } from "./protocolo";

const RAIZ = path.resolve("/tmp/rota-web");
const HOST = "rota-platina";

test("a raiz abre o index.html", () => {
  assert.equal(arquivoDaUrl("app://rota-platina/", RAIZ, HOST), path.join(RAIZ, "index.html"));
});

test("rotas com barra no fim abrem o index da pasta", () => {
  assert.equal(arquivoDaUrl("app://rota-platina/jogo/?id=NPWR99999_00", RAIZ, HOST), path.join(RAIZ, "jogo", "index.html"));
});

test("arquivos estáticos são servidos como estão", () => {
  assert.equal(arquivoDaUrl("app://rota-platina/_next/static/a.js", RAIZ, HOST), path.join(RAIZ, "_next", "static", "a.js"));
});

test("não deixa sair da pasta do build", () => {
  for (const url of [
    "app://rota-platina/../../etc/passwd",
    "app://rota-platina/%2e%2e/%2e%2e/etc/passwd",
    "app://rota-platina/..%2f..%2fetc%2fpasswd",
    "app://rota-platina/a%5c..%5c..%5cwindows",
    "app://rota-platina/%00.html",
    "app://outro-host/index.html",
  ]) {
    const arquivo = arquivoDaUrl(url, RAIZ, HOST);
    assert.ok(arquivo === null || arquivo.startsWith(RAIZ + path.sep), `escapou com ${url}: ${arquivo}`);
  }
});

test("tipos de arquivo corretos", () => {
  assert.equal(tipoDoArquivo("a.woff2"), "font/woff2");
  assert.equal(tipoDoArquivo("index.html"), "text/html; charset=utf-8");
});

test("a política só libera a API configurada", () => {
  const csp = politicaDeConteudo("https://api.exemplo.dev");
  assert.match(csp, /connect-src 'self' https:\/\/api\.exemplo\.dev/);
  assert.match(csp, /object-src 'none'/);
});
