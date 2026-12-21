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

## Cores

| Token | Valor | Uso |
|---|---|---|
| `--fundo` | `#07080B` | Fundo do app |
| `--superficie` | `#111319` | Cards |
| `--elevado` | `#191C24` | Cards sobre cards, campos |
| `--linha` | `#262A34` | Bordas de 1 px |
| `--texto` | `#F4F6FA` | Texto principal |
| `--texto-2` | `#8C93A3` | Texto de apoio |
| `--perdivel` | `#FF9F0A` | Avisos de troféu perdível (só para isso) |

## Tipografia

- Títulos: Inter Tight, 600–700, espaçamento −0,02 em.
- Texto: Inter, 400–600.
- Números grandes (porcentagem, horas): Inter Tight com algarismos tabulares.

## Tom de voz

Direto, curto, como um amigo que já platinou. Imperativo gentil: "Pegue os 3 colecionáveis", não "Você deverá coletar". Avisos de perdível sempre dizem *onde* e *o que fazer*.

## Movimento

Rápido para responder, devagar para celebrar. Tokens em `apps/web/lib/movimento.ts`; receitas na skill `.claude/skills/rota-animacoes`.
