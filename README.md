# Rota Platina

Guia de platinas do PlayStation que pega o jogador pela mão: você escolhe o jogo que está jogando e o app diz o próximo passo, avisa o que é perdível e mostra o roteiro completo até a platina. Um especialista de IA (Claude) responde dúvidas no guia, por texto ou voz.

Para usar, crie uma conta (e-mail e senha) e conecte sua ID online da PSN. Os guias só abrem com a conta logada.

Roda numa segunda tela (celular, navegador ou o app de PC) enquanto você joga no console.

## O que tem aqui

| Pasta | O que é | Stack |
|---|---|---|
| `apps/api` | Troféus da PSN (API não oficial) e o Especialista Rota | FastAPI, PSNAWP, Anthropic SDK |
| `apps/web` | O app: Início, Guia (Agora e Roteiro), Perfil, celebração da platina | Next.js 16 (export estático), React 19, Motion |
| `apps/desktop` | App para Windows que empacota o web | Electron 45, electron-builder |
| `.claude/agents` | Agentes: PRD, design, animação, segurança, testes | |
| `.claude/skills/rota-animacoes` | Receitas de movimento da marca | |
| `docs/` | Produto, marca, arquitetura e PRDs | |

## Rodar em casa

Pré-requisitos: Python 3.12+, Node 22+.

```bash
# API (sem chaves ela roda em modo demonstração)
cd apps/api
python -m venv .venv && . .venv/bin/activate      # no Windows: .venv\Scripts\activate
pip install -e ".[dev]"
cp .env.example .env                              # preencha só se quiser dados reais
uvicorn app.main:app --reload                     # http://localhost:8000

# Web (outra aba do terminal, na raiz do projeto)
npm install
NEXT_PUBLIC_API_URL=http://localhost:8000 npm run dev:web   # http://localhost:3000
# sem NEXT_PUBLIC_API_URL o web usa dados de exemplo
```

## App de PC (Windows)

```bash
npm install
npm run app:pc        # abre o app
npm run instalador    # gera apps/desktop/release/*.exe (no Windows)
```

No Linux o `.exe` portátil sai sem o wine, mas o instalador (NSIS) precisa dele. O caminho mais simples é o workflow `CI`, que gera os dois num runner Windows e deixa para baixar em Actions.

O `.exe` ainda não é assinado: o Windows mostra o aviso do SmartScreen ("Mais informações" → "Executar assim mesmo"). Para distribuir de verdade, assine com um certificado de assinatura de código.

## Testes

```bash
cd apps/api && pytest -q     # 26 testes
npm test                     # web (Vitest) + desktop (node:test)
```

## Segurança, em uma linha cada

- O NPSSO da PSN e a chave da Anthropic ficam só no servidor, em variáveis `RP_*`. Nunca no web, no app de PC ou no git.
- Senhas com Argon2id; tokens de sessão guardados só como hash; limites em Entrar e Criar conta.
- Use o NPSSO de uma conta PSN dedicada ao serviço, nunca a sua pessoal.
- A API limita chamadas por IP (IA: 10/min, roteiro: 5/min) e trata o que vem da PSN como dado, não como instrução para a IA.
- O app de PC roda com `sandbox`, `contextIsolation`, sem Node na página, CSP própria e só libera o microfone.

Detalhes em `docs/arquitetura.md`.
