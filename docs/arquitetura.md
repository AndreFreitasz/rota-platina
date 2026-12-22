# Arquitetura

```
 Celular / navegador ─┐
                      ├─ web (Next, export estático) ── HTTPS ──> API FastAPI ──> PSN (API não oficial, NPSSO)
 App de PC (Electron)─┘                                              └──────────> Claude (Anthropic)
```

O web é estático: pode ir para Cloudflare Pages, Vercel ou qualquer CDN. O app de PC leva o mesmo build dentro do instalador. Só a API tem segredos.

## API (`apps/api`)

| Rota | Login | Limite | O que faz |
|---|---|---|---|
| `GET /health` | não | livre | Saúde |
| `POST /auth/cadastro` | não | 3/min, 20/h | Cria a conta e devolve o token |
| `POST /auth/entrar` | não | 5/min, 30/h | Devolve um token novo |
| `POST /auth/sair` | sim | 60/min | Revoga o token atual |
| `GET /eu` | sim | 60/min | Dados da conta |
| `PUT /eu/psn` | sim | 60/min | Conecta a ID da PSN (confere na PSN antes) |
| `DELETE /eu` | sim | 5/min | Exclui a conta (pede a senha) |
| `GET /eu/jogos` | sim + PSN | 60/min | Jogos e progresso da conta |
| `GET /eu/jogos/{jogo_id}/trofeus` | sim + PSN | 60/min | Troféus do jogo |
| `POST /guia/proximo-passo` | sim + PSN | 10/min | Especialista: próximo passo ou resposta |
| `POST /guia/roteiro` | sim + PSN | 5/min | Guia geral da IA para jogos sem guia completo |

Não existe rota que aceite uma ID da PSN qualquer: tudo sai da conta logada, para ninguém usar a nossa conta PSN para consultar terceiros.

- **Contas**: SQLAlchemy. SQLite no desenvolvimento, Postgres em produção (`RP_DATABASE_URL`, extra `postgres`). As tabelas nascem sozinhas por enquanto; quando o esquema mudar em produção, entra o Alembic.
- **Senhas**: Argon2id (`argon2-cffi`). Login com e-mail inexistente gasta o mesmo tempo que com senha errada, e a mensagem é a mesma.
- **Sessão**: token aleatório de 256 bits no cabeçalho `Authorization: Bearer`. O banco guarda só o SHA-256. Vale 30 dias (`RP_SESSAO_DIAS`) e sair revoga.

- **Modo demonstração**: sem `RP_PSN_NPSSO` ou sem `RP_ANTHROPIC_API_KEY`, a parte que falta responde com dados de exemplo. `/docs` só aparece nesse modo.
- **Cache**: respostas da PSN ficam 10 min em memória (`RP_CACHE_SEGUNDOS`). Para mais de uma instância, trocar por Redis.
- **NPSSO da PSN**: vale 60 dias a partir de quando é copiado (o `expires_in` da Sony vem em segundos: 5.184.000 = 60 dias) e cai na hora se a sessão daquele navegador for encerrada. O atual vence por volta de 20/02/2027. Para trocar: pegar outro em https://ca.account.sony.com/api/v1/ssocookie, editar `RP_PSN_NPSSO` na Vercel e republicar. Quando vence, o log mostra `PSNAWPAuthenticationError`.
- **IP real**: atrás da Cloudflare, ligue `RP_CONFIAR_IP_CLOUDFLARE=true` para o limite usar `CF-Connecting-IP`. Sem a Cloudflare, deixe desligado (o cabeçalho pode ser forjado).
- **IA**: o Claude responde sempre por ferramenta com schema (`ProximoPasso`, `Roteiro`). Dados da PSN e perguntas do usuário vão dentro de `<dados>`, e o prompt de sistema manda tratá-los como dado.

## Web (`apps/web`)

- Páginas: `/entrar/`, `/cadastro/`, `/conectar-psn/`, `/` (Início), `/jogo/?id=` (Guia: Agora e Roteiro), `/perfil/`, `/platina/` (prévia da celebração).
- `components/Guarda.tsx` decide o acesso: sem sessão, só Entrar e Criar conta; sem ID da PSN, só Conectar PSN. A sessão fica em `lib/sessao.tsx` e o token no `localStorage`.
- `NEXT_PUBLIC_API_URL` aponta para a API. Sem ela, usa `lib/exemplo.ts` e uma conta de demonstração guardada só no aparelho.
- Voz: Web Speech API (reconhecimento e fala em pt-BR). No Electron o reconhecimento do Chromium depende de serviço do Google e pode não funcionar; o plano é transcrever no servidor.

## App de PC (`apps/desktop`)

- Protocolo próprio `app://rota-platina` servindo `resources/web`, com bloqueio de `../` e de barras codificadas (testado em `protocolo.test.ts`).
- `sandbox`, `contextIsolation`, sem `nodeIntegration`, sem `webview`, uma janela só.
- CSP por resposta: scripts só do próprio app, `connect-src` só para a API configurada (`RP_API_ORIGEM` no build).
- Links externos abrem no navegador, e só `https`. Permissões: só microfone, só para o app.

## Próximos passos técnicos

1. E-mails: confirmação de cadastro e "esqueci minha senha".
2. Assinatura Pro (Stripe ou Mercado Pago) e limites do plano Grátis.
3. Favoritos, descrição do perfil, roteiros curados e cache compartilhado no banco.
4. Atualização automática do app de PC (`electron-updater`) e assinatura do `.exe`.
5. Transcrição de voz no servidor.
