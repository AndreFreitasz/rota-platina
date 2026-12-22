---
name: rota-animacoes
description: Receitas de movimento do Rota Platina (tokens, transições de tela, progresso da rota, roteiro, abas, celebração da platina, conquistas do perfil) com a biblioteca Motion. Use ao criar ou revisar qualquer animação ou transição em apps/web.
---

# Movimento do Rota Platina

Rápido para responder, devagar para celebrar. O movimento conta a rota: do bronze (pedra bruta) até a platina (diamante).

## Tokens (espelho de `apps/web/lib/movimento.ts`)

| Token | Valor | Quando |
|---|---|---|
| `duracao.micro` | 0,18 s | Toque, hover, troca de estado, ícone girando |
| `duracao.transicao` | 0,32 s | Card entrando, aba trocando, painel abrindo |
| `duracao.rota` | 0,64 s | Barra ou anel de progresso correndo |
| `duracao.platina` | 1,2 s | Só o momento da platina |
| `duracao.arte` | 0,9 s | Arte do jogo assentando atrás de um card |
| `duracao.palco` | 2,6 s | Arte aproximando na celebração |
| `duracao.faisca` | 2,4 s | Uma faísca subindo |
| `curva.travessia` | `[0, 0, 1, 1]` | Velocidade constante: reflexos que atravessam |
| `duracao.espera` | 2,8 s | Uma passada da faixa de espera da IA |
| `sequenciaHeroi` | capa 0,54 s, anel +0,12 s | Topo do guia: capa e anel sobem depois da arte |
| `sequenciaMoldura` | (ver `lib/movimento.ts`) | Moldura nova assenta com `molaPlatina`, brilho passa uma vez (Platina, Diamante, Lenda) |
| `sequenciaConquista` | (ver `lib/movimento.ts`) | Medalhas desbloqueadas entram com mola e brilham uma vez; bloqueadas paradas |
| `curva.saida` | `[0.2, 0.8, 0.2, 1]` | Padrão de tudo |
| `curva.enfase` | `[0.2, 1.2, 0.3, 1]` | Passo leve além do alvo, só em celebração |
| `mola` | rigidez 420, amortecimento 36 | Indicador de aba, elementos que seguem o dedo |
| `molaPlatina` | rigidez 260, amortecimento 16 | Diamante da platina e emblemas de conquista |
| `escalonamento` | 0,06 s | Atraso entre itens de uma lista |

Importe sempre de `@/lib/movimento`. Se precisar de um valor novo, adicione lá com comentário, não no componente.

## Regras

1. Anime `transform` (`x`, `y`, `scale`, `rotate`, `scaleX`) e `opacity`. Em SVG, `pathLength`.
2. Exceção única: a altura do acordeão do Roteiro (`height: 0 → "auto"`), com `overflow: hidden` e `duracao.transicao`. Não use altura animada em outro lugar.
3. `const reduzir = useReducedMotion()` em todo componente animado. Com `reduzir`:
   - `initial={false}` (o elemento já nasce no estado final), ou
   - `transition={{ duration: 0 }}`.
   - Barras e anéis começam já no valor certo (`initial={{ scaleX: reduzir ? valor : 0 }}`).
4. Uma coisa chama atenção por vez. Listas entram escalonadas; nunca mais de 8 itens animados em sequência (os outros entram juntos com o 8º).
5. Elementos decorativos (raios, brilho, fundo) levam `aria-hidden="true"`.
6. Nada pisca mais de 3 vezes por segundo.

## Receitas

### Entrar na tela (card, painel)
```tsx
<motion.div
  initial={reduzir ? false : { opacity: 0, y: 8 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: duracao.transicao, ease: curva.saida }}
/>
```

### Lista escalonada (troféus, platinas do perfil)
```tsx
{itens.map((item, i) => (
  <motion.li
    key={item.id}
    initial={reduzir ? false : { opacity: 0, y: 12, scale: 0.96 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    transition={{ delay: reduzir ? 0 : Math.min(i, 7) * escalonamento, duration: duracao.transicao, ease: curva.saida }}
  />
))}
```

### Rota avançando (barra de progresso)
Barra com `transform-origin: left` e o gradiente `--gradiente-rota` (bronze → prata → ouro → platina).
```tsx
<motion.span
  style={{ transformOrigin: "left" }}
  initial={{ scaleX: reduzir ? valor : 0 }}
  animate={{ scaleX: valor }}
  transition={{ duration: reduzir ? 0 : duracao.rota * 1.4, ease: curva.saida }}
/>
```

### Anel de progresso
`motion.circle` com `pathLength` de 0 até `porcentagem / 100`, `duracao.rota * 1.6`. O número no centro não conta de 0 até o valor: aparece pronto (contar distrai e atrasa a leitura).

### Abas (Agora | Roteiro)
Fundo da aba ativa com `layoutId="aba-ativa"` e `mola`. O conteúdo troca com `AnimatePresence mode="wait"`, saída para `y: -8` e entrada de `y: 8`.

### Roteiro (acordeão de etapas)
- Abrir: `AnimatePresence initial={false}` com `height: 0 → "auto"` e opacidade, `duracao.transicao`.
- Troféus da etapa entram escalonados (`y: 6`, `escalonamento`).
- Seta gira 180° em `duracao.micro`.
- Barra da etapa: receita "Rota avançando" com `duracao.rota`.

### Próximo passo concluído ("Marcar como feito")
1. Botão: `scale: 0.97` no toque (`duracao.micro`).
2. Card atual sai para a esquerda (`x: -24`, `opacity: 0`), o novo entra da direita (`x: 24 → 0`). É a rota andando.
3. Quando o progresso vier da API, o anel e a barra avançam em seguida (`delay: duracao.transicao`).

Já implementado em `app/jogo/page.tsx` (passos 1 e 2).

### Celebração da platina (`components/Celebracao.tsx`)
Só para jogos platinados, com a arte, as cores e a fonte do jogo. A sequência fica em `sequenciaPlatina` (`lib/movimento.ts`); a página (`app/platina/page.tsx`) só monta a celebração com a arte decodificada (espera até 800 ms).

| t | O quê | Como |
|---|---|---|
| 0,00 | Arte do jogo acende e assenta (sem arte: fundo na cor do jogo) | `opacity 0 → 1`, `scale 1.14 → 1`, `duracao.palco`, `curva.saida`; começa no `onLoad` da imagem |
| 0,15 | Diamante gira e cresce | `scale 0.4 → 1`, `rotate -45 → 0`, `molaPlatina`; opacidade em tween `duracao.transicao` |
| 0,40 | Raios na cor do jogo | `opacity` e `scale 0.8 → 1`; o giro contínuo usa a propriedade CSS `rotate`, nunca `transform` (o Motion já usa `transform`) |
| 0,55 | Reflexo atravessa a arte, uma vez (só com arte) | `x -120% → 120%`, `opacity [0, 1, 0]`, `duracao.rota`, `curva.travessia` |
| 0,60 | Nome do jogo sobe, na fonte do tema | `y 16 → 0` |
| 0,90 | Números, um a um | `y 16 → 0`, escalonados em `escalonamentoCelebracao` (0,08 s) |
| 1,40 | Conquista (se houver) | `y 16 → 0` |
| 1,80 | Botão "Ver na minha estante" | `opacity 0 → 1` |
| 2,10 | Faíscas (6, uma a cada `escalonamentoFaiscas` = 0,35 s, repetem 1 vez) | `y 12 → -48`, `scale 0.6 → 1`, `opacity [0, 1, 0]`, `duracao.faisca` |

Com `reduzir`, tudo aparece de uma vez: sem reflexo, sem faíscas, raios parados, brilho do diamante estático. A celebração automática só toca uma vez por platina nova (`lib/celebradas.ts`; no primeiro acesso as platinas antigas entram como já vistas).

### Brilho e carregamento
- Brilho do emblema: um halo num `::before` que pulsa só na `opacity` (`.emblema-brilho`). Nunca anime `filter`.
- Carregando: a faixa clara é um `::after` que anda com `transform: translateX`. Nunca anime `background-position`.
- Nada de `backdrop-filter` em elementos que se movem ou ficam sobre uma arte que se move: use fundo mais opaco.

### Conquista do perfil (franquia completa, 10/25/50/100 platinas)
Versão curta da celebração, dentro do card: emblema com `molaPlatina` (`scale 0.6 → 1`), um brilho que passa uma vez (`x` de −100% a 100% num pseudo-elemento com gradiente, `duracao.platina`) e o texto subindo em 0,3 s. Conquistas bloqueadas ficam em 40% de opacidade, sem animação.

### Estante de platinas (perfil)
Diamantes entram escalonados como lista. Ao passar o mouse ou tocar: `scale: 1.04` e `y: -2` com `mola`. Nada de rotação contínua.

## Desempenho

- Sem "Layout" na aba Performance durante a animação. Se aparecer, algo está animando propriedade de layout.
- `will-change` só em elementos grandes da celebração, e removido no fim.
- Sombras e desfoques ficam estáticos; anime a opacidade de uma camada que já tem a sombra.

## Conferir

1. `npm run test -w apps/web` passa.
2. Playwright: capture quadros da celebração em 0, 150, 400, 600, 900 e 1400 ms e confirme a ordem.
3. Repita com `reducedMotion: "reduce"`: estado final, sem deslocamento.
