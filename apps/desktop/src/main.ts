import { app, BrowserWindow, net, protocol, session, shell } from "electron";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { API_ORIGEM, ESQUEMA, HOST, URL_DEV } from "./config";
import { arquivoDaUrl, politicaDeConteudo, tipoDoArquivo } from "./protocolo";

const DEV = process.argv.includes("--dev");
const ORIGEM_APP = `${ESQUEMA}://${HOST}`;
const CSP = politicaDeConteudo(API_ORIGEM);

// Os arquivos do Next exportado ficam em resources/web no instalador, e em apps/web/out no desenvolvimento.
const raizWeb = app.isPackaged ? path.join(process.resourcesPath, "web") : path.join(__dirname, "..", "..", "web", "out");

protocol.registerSchemesAsPrivileged([
  { scheme: ESQUEMA, privileges: { standard: true, secure: true, supportFetchAPI: true, codeCache: true } },
]);

if (!app.requestSingleInstanceLock()) app.quit();

function servirArquivos() {
  protocol.handle(ESQUEMA, async (pedido) => {
    const arquivo = arquivoDaUrl(pedido.url, raizWeb, HOST);
    const alvo = arquivo ?? path.join(raizWeb, "404.html");
    const resposta = await net.fetch(pathToFileURL(alvo).toString()).catch(() => null);
    if (!resposta || !resposta.ok) {
      return new Response("Não encontrado", { status: 404, headers: { "Content-Security-Policy": CSP } });
    }
    return new Response(resposta.body, {
      status: arquivo ? 200 : 404,
      headers: { "Content-Type": tipoDoArquivo(alvo), "Content-Security-Policy": CSP, "X-Content-Type-Options": "nosniff" },
    });
  });
}

function permissoes() {
  // Sem corretor ortográfico: evita o download de dicionários de servidores externos.
  session.defaultSession.setSpellCheckerEnabled(false);
  // Só o microfone (pergunta por voz), e só para o próprio app. Todo o resto é negado.
  const permitido = (permissao: string, origem: string | undefined) =>
    permissao === "media" && !!origem && (origem.startsWith(ORIGEM_APP) || (DEV && origem.startsWith(URL_DEV)));
  session.defaultSession.setPermissionRequestHandler((_wc, permissao, responder, detalhes) =>
    responder(permitido(permissao, detalhes.requestingUrl)),
  );
  session.defaultSession.setPermissionCheckHandler((_wc, permissao, origem) => permitido(permissao, origem));
}

function criarJanela() {
  const janela = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 380,
    minHeight: 640,
    title: "Rota Platina",
    backgroundColor: "#07080B",
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: false,
    },
  });

  janela.once("ready-to-show", () => janela.show());

  // Links externos abrem no navegador padrão; nada abre janela nova dentro do app.
  janela.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) void shell.openExternal(url);
    return { action: "deny" };
  });

  janela.webContents.on("will-navigate", (evento, url) => {
    const interno = url.startsWith(`${ORIGEM_APP}/`) || (DEV && url.startsWith(URL_DEV));
    if (!interno) {
      evento.preventDefault();
      if (url.startsWith("https://")) void shell.openExternal(url);
    }
  });

  void janela.loadURL(DEV ? URL_DEV : `${ORIGEM_APP}/`);
  return janela;
}

app.on("web-contents-created", (_evento, conteudo) => {
  conteudo.on("will-attach-webview", (evento) => evento.preventDefault());
});

app.on("second-instance", () => {
  const [janela] = BrowserWindow.getAllWindows();
  if (janela) {
    if (janela.isMinimized()) janela.restore();
    janela.focus();
  }
});

app.whenReady().then(() => {
  servirArquivos();
  permissoes();
  criarJanela();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) criarJanela();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
