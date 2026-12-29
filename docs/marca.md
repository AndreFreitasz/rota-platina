# Marca

Canvas com identidade, protótipos de celular e desktop: https://claude.ai/artifact/71oZ62u8JpKs1fmWTNYzka

## Conceito: da pedra bruta ao diamante

Cada nível de troféu é uma pedra num estágio de lapidação. A marca é a rota que liga as pedras até o diamante.

| Nível | Pedra | Forma | Cor |
|---|---|---|---|
| Bronze | Pedra bruta | Losango simples | `#C9835A` |
| Prata | Lapidada | Hexágono | `#BFC5CE` |
| Ouro | Facetada | Octógono | `#E8B84A` |
| Platina | Diamante brilhante | Diamante | `#8EC2FF` → `#5E9BFF` |

A platina é azulada de propósito, para nunca ser confundida com a prata.

## Linguagem: álbum de figurinhas

Cada troféu é uma figurinha. O que falta é um espaço tracejado; o conquistado aparece colado (piscina). Uma rota desenhada à mão costura as etapas. O jogo é o pôster em cima; o guia é a página de papel embaixo, feita para ler.

## Cores (`apps/web/app/album.css`)

| Token | Valor | Uso |
|---|---|---|
| `--noite` | `#16123F` | Fundo do app e texto sobre papel |
| `--papel` | `#F3F1FF` | Página do guia, figurinhas, barra de navegação |
| `--goiaba` | `#FF4D74` | A rota, a fita e os passos |
| `--manga` | `#FFC22E` | Ação principal, foco e dicas |
| `--piscina` | `#3DE0D0` | Conquistado |

Texto sobre goiaba, manga e piscina é sempre `--noite`. Os níveis (bronze a platina) mantêm forma e cor das pedras.

## Tipografia

- Títulos: Anybody, 850–900, larga (118–140%).
- Texto: Hanken Grotesk, 16–17 px no guia, linhas de até 68 caracteres.
- O nome do jogo no topo do guia usa a fonte do tema dele.

## Tom de voz

Direto, curto, como um amigo que já platinou. Imperativo gentil: "Pegue os 3 colecionáveis", não "Você deverá coletar". Avisos de perdível sempre dizem *onde* e *o que fazer*.

## Movimento

Rápido para responder, devagar para celebrar. Tokens em `apps/web/lib/movimento.ts`; receitas na skill `.claude/skills/rota-animacoes`.
