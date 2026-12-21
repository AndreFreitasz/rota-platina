# Arquitetura

```
 Celular / navegador ─┐
                      ├─ web (Next, export estático) ── HTTPS ──> API FastAPI ──> PSN (API não oficial, NPSSO)
 App de PC (Electron)─┘                                              └──────────> Claude (Anthropic)
```

O web é estático: pode ir para Cloudflare Pages, Vercel ou qualquer CDN. O app de PC leva o mesmo build dentro do instalador. Só a API tem segredos.

## API (`apps/api`)

| Rota | Limite | O que faz |
|---|---|---|
| `GET /health` | livre | Saúde |
| `GET /jogadores/{online_id}/jogos` | 60/min | Jogos e progresso |
| `GET /jogadores/{online_id}/jogos/{jogo_id}/trofeus` | 60/min | Troféus do jogo |
| `POST /guia/proximo-passo` | 10/min | Especialista: próximo passo ou resposta |
| `POST /guia/roteiro` | 5/min | Guia geral da IA para jogos sem guia completo |

- **Modo demonstração**: sem `RP_PSN_NPSSO` ou sem `RP_ANTHROPIC_API_KEY`, a parte que falta responde com dados de exemplo. `/docs` só aparece nesse modo.
- **Cache**: respostas da PSN ficam 10 min em memória (`RP_CACHE_SEGUNDOS`). Para mais de uma instância, trocar por Redis.
- **IP real**: atrás da Cloudflare, ligue `RP_CONFIAR_IP_CLOUDFLARE=true` para o limite usar `CF-Connecting-IP`. Sem a Cloudflare, deixe desligado (o cabeçalho pode ser forjado).
- **IA**: o Claude responde sempre por ferramenta com schema (`ProximoPasso`, `Roteiro`). Dados da PSN e perguntas do usuário vão dentro de `<dados>`, e o prompt de sistema manda tratá-los como dado.

## Web (`apps/web`)

- Páginas: `/` (Início), `/jogo/?id=` (Guia: Agora e Roteiro), `/perfil/`, `/platina/` (prévia da celebração).
- `NEXT_PUBLIC_API_URL` aponta para a API. Sem ela, usa `lib/exemplo.ts`.
- Voz: Web Speech API (reconhecimento e fala em pt-BR). No Electron o reconhecimento do Chromium depende de serviço do Google e pode não funcionar; o plano é transcrever no servidor.

## App de PC (`apps/desktop`)

- Protocolo próprio `app://rota-platina` servindo `resources/web`, com bloqueio de `../` e de barras codificadas (testado em `protocolo.test.ts`).
- `sandbox`, `contextIsolation`, sem `nodeIntegration`, sem `webview`, uma janela só.
- CSP por resposta: scripts só do próprio app, `connect-src` só para a API configurada (`RP_API_ORIGEM` no build).
- Links externos abrem no navegador, e só `https`. Permissões: só microfone, só para o app.

## Próximos passos técnicos

1. Login do jogador: hoje o app pede o Online ID. Depois, conta própria (e-mail ou Google) e assinatura (Stripe ou Mercado Pago).
2. Banco (Postgres) para favoritos, descrição, roteiros curados e cache compartilhado.
3. Atualização automática do app de PC (`electron-updater`) e assinatura do `.exe`.
4. Transcrição de voz no servidor.
