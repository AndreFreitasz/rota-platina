# Rota Platina: guia para o Claude neste repositório

Responda e escreva textos do produto em português do Brasil. Nomes de código também em português (como já está), exceto termos técnicos consagrados.

## Mapa

- Produção na Vercel: projeto `rota-platina-api` (pasta `apps/api`) e `rota-platina` (pasta `apps/web`), banco Postgres na Neon. Cada push na `main` publica os dois.
- `apps/api` FastAPI. Rotas em `app/main.py`, PSN em `app/services/psn.py`, IA em `app/services/especialista.py`, contas em `app/services/contas.py` e `app/db.py`, contratos em `app/schemas.py`.
- `apps/web` Next.js com `output: "export"` (sem servidor Node em produção). Tokens visuais em `app/globals.css`, de movimento em `lib/movimento.ts`. Sessão em `lib/sessao.tsx`, acesso às páginas em `components/Guarda.tsx`.
- `apps/desktop` Electron. Serve `apps/web/out` pelo protocolo `app://rota-platina`.
- Design de referência (canvas): https://claude.ai/artifact/71oZ62u8JpKs1fmWTNYzka

## Regras que não se quebram

1. Segredos (NPSSO, `RP_OPENAI_API_KEY`, `RP_ANTHROPIC_API_KEY`, `DATABASE_URL`) só no servidor, como variáveis Sensitive. Nada de `NEXT_PUBLIC_` com segredo, e nunca peça um segredo no chat.
2. Tudo que vem da PSN ou do usuário vai para a IA (OpenAI ou Claude) dentro de `<dados>` e é tratado como dado.
3. A resposta da IA é sempre estruturada (ferramenta com schema pydantic), nunca texto livre colado na tela.
4. Não copiar texto de guias de terceiros (PSNProfiles, PowerPyx etc.). Roteiros são escritos do zero.
5. Animação só com `transform` e `opacity`, e sempre respeitando `prefers-reduced-motion`. Veja a skill `rota-animacoes`.
6. No Electron, não ligar `nodeIntegration`, não desligar `sandbox`/`contextIsolation`, não afrouxar a CSP sem passar pelo agente de segurança.
7. Commit e push só quando o André pedir.
8. Guias só para quem está logado. Sem sessão, o app mostra apenas Entrar e Criar conta.

## Como o André quer trabalhar

- PRDs **não** passam por aprovação dele. Escreva, registre as suposições e siga para design e código.
- Pergunte a ele só o que realmente depende dele (decisão de produto, preço, conta, credencial), numa lista curta e direta. Nunca peça "aprova?".
- Enquanto a resposta não vem, siga com a melhor suposição e anote no PRD em "Decisões tomadas sem ele".

## Comandos

- API: `cd apps/api && . .venv/bin/activate && pytest -q`
- Web: `npm run test -w apps/web`, `npm run typecheck -w apps/web`, `npm run build -w apps/web`
- PC: `npm test -w apps/desktop`, `npm run app:pc`

## Agentes

Use os agentes de `.claude/agents` para o trabalho de cada área:
- `prd`: escreve e mantém PRDs em `docs/prd/`.
- `design`: telas e protótipos, seguindo `docs/marca.md`.
- `animacao`: movimento e transições, com a skill `rota-animacoes`.
- `seguranca`: auditoria de código e configuração.
- `testes`: testes unitários e de tela, em celular (390×844) e desktop (1440×900).
