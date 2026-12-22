# Metadados dos jogos, busca, perfil e gamificação

Status: pronto para construir
Atualizado em: 22/12/2026

## Problema

Hoje o app é cinza e não puxa o jogador para a frente.

- **Nada diz "falta pouco".** A Júlia está a 3 troféus da platina de um jogo que largou em março. O Início mostra só o último jogo que ela abriu. Ninguém avisa que a platina está ali.
- **Sem cara de jogo.** A capa do "Jogando agora" é um quadrado vazio. A estante de platinas usa gradientes genéricos. A foto do perfil é uma bolinha com iniciais.
- **Só abre jogo que já tem troféu.** O Caio quer saber se a platina de um jogo é longa antes de comprar. Não existe busca: o app só lista os jogos da conta dele.
- **Celebração de mentira.** A celebração da platina só existe como prévia, com um jogo inventado ("Lâmina do Norte"). O botão "Ver a prévia da celebração da platina" ainda aparece no app de PC instalado.
- **Bugs no Guia.** Na aba Roteiro apareceu "signal timed out", em inglês. No Agora, o Próximo passo responde "O Especialista não respondeu agora". E "Marcar como feito" pede outra resposta à IA sem contar o que foi feito: o passo pode voltar igual, e cada abertura da aba gasta uma chamada.
- **Guia abre o jogo errado.** Se o `id` da página não está na biblioteca, o Guia cai no primeiro jogo da lista (`app/jogo/page.tsx`). Com busca, isso viraria bug visível.

## Para quem

- **Planos:** Grátis e Pro. Enquanto o Pro não existe, tudo fica liberado para todos (ver pergunta 3).
- **Onde:** celular (navegador), navegador no PC e app de PC (Electron).
- Só para quem está logado e com a PSN conectada, como o resto do app.

## Proposta

Seis blocos. As telas novas vão para o canvas de design (https://claude.ai/artifact/71oZ62u8JpKs1fmWTNYzka): Início com nível e "Quase lá", Busca, Guia de jogo fora da biblioteca, Perfil com foto e fundo, seletor de foto e fundo, estante temática e celebração temática.

### 1. Metadados dos jogos: capa, fundo e troféus

Tudo vem da própria PSN, pela PSNAWP 3.1 que já usamos. Sem chave nova.

| O quê | De onde (PSNAWP) |
|---|---|
| Ícone e progresso por jogo | `user.trophy_titles()` (já usado) |
| Totais de troféus da conta (para o XP) | `user.trophy_summary()` |
| Horas e imagem por jogo (só PS4 e PS5) | `user.title_stats()` |
| Capa, fundo, logo, capturas, plataformas | `psnawp.search(q, SearchDomain.FULL_GAMES)`: mídias com papel (`MASTER`, `GAMEHUB_COVER_ART`, `BACKGROUND`, `SCREENSHOT`, `LOGO`) |
| Gêneros e mais mídias | `psnawp.game_title(title_id, plataforma).get_details()` |
| Troféus de jogo que o usuário não tem | `psnawp.game_title(...).trophies()` |
| Ícone de cada troféu | `trophy_icon_url` (já usado) |
| Avatares da PSN | `user.profile()` → `avatars` (tamanhos s, m, l, xl) |

Cada jogo ganha um **tema**, guardado na tabela de metadados:

- **Cores:** paleta extraída da capa no servidor (cor de fundo e cor de destaque). O servidor escurece a cor de fundo até o texto claro (`--texto`) ter contraste de pelo menos 4,5:1.
- **Fonte:** escolhida de um catálogo próprio de fontes livres (licença OFL), empacotadas no app, a partir dos gêneros da PS Store. Nunca a fonte oficial do jogo.
- **Imagem:** o fundo do jogo (`BACKGROUND`; se não houver, `GAMEHUB_COVER_ART`; depois `MASTER`).
- **Não mudam com o tema:** as cores de nível (bronze, prata, ouro, platina) e o laranja de perdível.

Catálogo inicial sugerido. O `design` confere a licença de cada fonte e se ela tem os acentos do português antes de empacotar.

| Grupo de gêneros | Fonte sugerida |
|---|---|
| RPG, fantasia, aventura | Cinzel |
| Ficção científica | Orbitron |
| Ação, tiro, luta | Russo One |
| Corrida, esportes | Saira Condensed |
| Terror | IM Fell English |
| Família, plataforma, festa | Fredoka |
| Arcade, retrô, indie | Bungee |
| Sem gênero ou desconhecido | Inter Tight (a da marca) |

A fonte do tema aparece só no nome do jogo, em 24 px ou mais. O resto do texto continua em Inter.

Onde o tema aparece:
- **Completo** (imagem, cor e fonte): cards da estante de platinas e celebração.
- **Leve** (capa e cor de destaque): card "Jogando agora", cards do "Quase lá", resultados da busca e cabeçalho do Guia.

### 2. Cache e limites da PSN

O NPSSO em uso é da conta pessoal do André. Cada chamada à PSN expõe essa conta. A PSNAWP faz no máximo 1 chamada a cada 3 s por processo, mas na Vercel cada instância tem o seu limite. Por isso:

**Tudo que vem da PSN fica no Postgres**, com validade:

| Dado | Fonte | Validade |
|---|---|---|
| Biblioteca (jogos e progresso) | `trophy_titles` | 15 min, com botão "Atualizar" (1 vez a cada 5 min) |
| Totais de troféus (XP) | `trophy_summary` | 15 min |
| Troféus de um jogo com progresso | `user.trophies` | 15 min |
| Horas por jogo | `title_stats` | 6 h |
| Avatares da PSN | `profile` | 24 h |
| Metadados e mídias do jogo | `search` + `get_details` | 30 dias |
| Troféus de jogo fora da biblioteca | `game_title().trophies()` | 30 dias |
| Busca por termo | `search(FULL_GAMES)` | 7 dias |
| Data da platina de um jogo | troféu de platina (`earned_date_time`) | para sempre |
| Roteiro da IA | — | até a lista de troféus do jogo mudar |

**Limites:**
- **Contador global** no banco, somando todas as instâncias: no máximo 250 chamadas à PSN a cada 15 min. Acima disso, a API devolve o cache, mesmo vencido, com a data, e a tela mostra "Atualizado há …".
- **Por rota:** no máximo 2 chamadas novas à PSN. O que faltar (horas, avatar, data da platina) carrega depois ou na próxima visita. Com 1 chamada a cada 3 s, 4 chamadas seguidas já seriam 9 s de espera.
- **Por conta:** no máximo 40 chamadas novas à PSN por hora. Cache não conta.
- **PSN fora ou NPSSO vencido:** o app mostra o que tem no cache e avisa, sem quebrar.

### 3. Busca de qualquer jogo

- Campo "Buscar jogo" no Início, que leva à página `/busca/`. De 2 a 60 caracteres, com espera de 400 ms depois da última tecla.
- Resultados: capa, nome, plataformas e o selo "Na sua biblioteca" quando der para cruzar com os jogos da conta. Até 20 resultados. Sem preço.
- Abrir um resultado leva ao Guia do jogo, mesmo fora da biblioteca:
  - Cabeçalho com capa e tema.
  - Troféus com ícone, nome, descrição e nível, todos como não conquistados.
  - Aba **Roteiro:** o roteiro salvo daquele jogo; se ainda não houver, a IA monta a partir da lista de troféus.
  - Aba **Agora:** "Por onde começar", com a etapa 1 do roteiro (sem nova chamada à IA), e o Especialista para perguntas (gasta a cota normal).
- Para ler os troféus de um jogo que o usuário não tem, a PSN exige uma conta que já jogou aquele jogo. Ordem de tentativa: ID de troféus já guardado no banco → conta padrão da PSNAWP (um jogador de ranking) → a conta do servidor. Se nenhuma tiver jogado, a tela diz "A PSN ainda não liberou a lista de troféus desse jogo." Capa e informações continuam.
- Jogos de PS3, Vita e PC não aparecem na busca da PS Store (limite da PSN).
- A busca nunca procura pessoas: só `SearchDomain.FULL_GAMES`. Continua não existindo rota que aceite a ID da PSN de outra pessoa.

### 4. Guia: corrigir o Roteiro e o Próximo passo

Já feito: espera maior (70 s nas chamadas à IA), mensagens em português e motivo da falha no log. Esta entrega fecha o resto.

- **Roteiro salvo por jogo.** Gerado só com a lista de troféus, sem o progresso de ninguém. Guardado no banco por jogo e plataforma, junto de um resumo (hash) da lista de troféus. Vale para todas as contas. O app junta o roteiro com os troféus da pessoa na hora, como já faz. Se a lista mudar (DLC nova), gera de novo na próxima abertura.
- **Próximo passo salvo por conta e jogo.** Abrir a aba Agora mostra o passo salvo, sem chamar a IA. A IA só é chamada quando: não há passo salvo, a pessoa marca como feito, faz uma pergunta, ou ganhou troféus desde o último passo.
- **Marcar como feito** manda o título do passo concluído. O servidor guarda (até 20 por jogo) e envia os últimos feitos para a IA, dentro de `<dados>`. O Início mostra o passo salvo no servidor, igual em qualquer aparelho.
- **Falta de crédito na IA** vira motivo próprio no log ("sem crédito"). A tela diz: "O Especialista está fora do ar agora. O roteiro salvo continua aqui." Nenhum detalhe do provedor na tela.
- **Jogo inexistente na página:** `/jogo/?id=` de jogo fora da biblioteca abre o jogo certo (bloco 3), nunca o primeiro da lista.

### 5. Celebração da platina de verdade

- Sai o botão "Ver a prévia da celebração da platina". A página `/platina/` deixa de ter dados fixos.
- A celebração só existe para jogos platinados pelo usuário:
  - **Automática**, uma vez, quando aparece uma platina nova desde a última visita. Fica registrado no banco, então não repete em outro aparelho.
  - **Manual**, tocando no card do jogo na estante do Perfil.
- **Visual:** a imagem do jogo ao fundo e a animação por cima (diamante, raios, brilho). A imagem cresce devagar (`scale` de 1 para 1,06 em 1,2 s). Nome do jogo na fonte do tema; fundo e raios na cor do tema. O diamante continua azul-platina.
- **Números, só com o que a PSN dá:**
  - "100% dos troféus".
  - "X h jogadas": tempo total do `title_stats`. A PSN não informa o tempo até a platina. Sem dado, a linha some.
  - "Nª platina sua" na celebração automática. A platina nova é a mais recente, então N é o total de platinas da conta; com várias novas, a ordem segue a data. Na manual, "Platinado em mm/aaaa" quando a data estiver no banco; sem data, a linha some.
- **Primeiro acesso depois desta entrega:** as platinas que já existem entram como celebradas. Nada de 40 celebrações seguidas.
- **Estante temática:** cada card de platina usa a imagem, a cor e a fonte do jogo, com camada escura sob o texto.

### 6. Perfil com personalidade e gamificação

**Foto e fundo**
- Foto: escolher entre o avatar da PSN e a arte de um jogo da biblioteca (capa ou ícone). Sem upload nesta entrega (ver pergunta 1). Sem escolha e sem avatar, ficam as iniciais.
- Fundo do perfil: wallpaper de qualquer jogo da biblioteca ou achado na busca (`BACKGROUND`, `GAMEHUB_COVER_ART` ou `SCREENSHOT`). Prévia antes de salvar e botão "Remover fundo".
- O app nunca manda uma URL para a API. Manda a escolha: avatar da PSN, ou jogo + papel da imagem. O servidor monta a URL a partir do que já tem no banco e só aceita domínios de imagem da PlayStation.

**Nível da rota**
- XP por troféu: bronze 15, prata 30, ouro 90, platina 300. Somado a partir de `trophy_summary()`: 1 chamada para a conta inteira.
- Nível: o XP total para chegar ao nível n é 50 × n × (n − 1). Do nível n para o n + 1 faltam 100 × n XP.
- Faixas no conceito da marca: **Pedra bruta** (1 a 9), **Lapidada** (10 a 24), **Facetada** (25 a 49), **Diamante** (50 ou mais).
- Barra até o próximo nível: "Faltam 340 XP para o nível 13".
- É o nível do Rota, não o nível oficial da PSN. A tela diz: "Seu nível no Rota, contado pelos seus troféus."
- Subiu de nível desde a última visita: versão curta da celebração (receita "Conquista do perfil" da skill `rota-animacoes`), uma vez.

**Quase lá (Início)**
- Os jogos mais perto da platina: só os que têm platina e ainda não foram platinados.
- Ordem: menos troféus faltando; no empate, maior porcentagem. 3 no celular, 5 no desktop.
- Cada card: capa, nome e "Faltam N troféus para a platina". Toque abre o Guia.

**Próxima conquista e horas (Perfil)**
- "Mais N platinas e você chega a 10", com os marcos que já existem (1, 10, 25, 50, 100, 250).
- Horas por jogo (PS4 e PS5) com `title_stats()`: os 8 jogos com mais horas.

**Tom:** frases curtas, imperativo gentil, sem prometer tempo que não sabemos. Exemplos: "Faltam 2 troféus para a platina." "Subiu para o nível 13." "Mais 3 platinas e você chega a 10."

### Rotas novas e alteradas

`{id}` de jogo aceita `NPWR00000_00` (troféus) ou `CUSA00000_00` / `PPSA00000_00` (PS Store).

| Rota | Limite | O que faz | PSN: chamadas novas (máx.) | IA |
|---|---|---|---|---|
| `GET /eu/resumo` | 60/min | Nível, XP, Quase lá, próxima conquista | 2 | 0 |
| `GET /eu/horas` | 60/min | Horas por jogo | 1 | 0 |
| `GET /eu/aparencia/opcoes` | 30/min | Avatar da PSN e artes disponíveis | 1 | 0 |
| `PUT /eu/aparencia` | 10/min | Salva foto e fundo | 0 | 0 |
| `GET /eu/platinas` | 60/min | Platinas com tema, data e se já foi celebrada | 1 | 0 |
| `POST /eu/platinas/{id}/celebrada` | 30/min | Marca a celebração como vista | 0 | 0 |
| `GET /jogos/busca?q=` | 10/min e 100/dia por conta | Busca na PS Store | 1 | 0 |
| `GET /jogos/{id}` | 60/min | Metadados e tema | 2 | 0 |
| `GET /jogos/{id}/trofeus` | 30/min; 20 jogos novos/dia por conta | Troféus de jogo fora da biblioteca | 2 | 0 |
| `POST /guia/roteiro` (alterada) | 5/min | Devolve o salvo; gera só se não houver | 0 a 2 | 0 ou 1 |
| `POST /guia/proximo-passo` (alterada) | 10/min | Aceita `feito`; devolve o salvo quando der | 0 a 2 | 0 ou 1 |

### Dados novos no banco

Só tabelas novas. Sem Alembic, o `create_all` cria tabela nova, mas não acrescenta coluna em `usuarios`.

| Tabela | Chave | Guarda | Dado pessoal? |
|---|---|---|---|
| `jogos_meta` | ID de troféus e/ou title_id | nome, plataformas, imagens por papel, gêneros, paleta, fonte | Não |
| `jogos_trofeus` | jogo + plataforma | definições dos troféus e hash | Não |
| `roteiros` | jogo + plataforma + hash | roteiro da IA, modelo, data | Não |
| `buscas` | termo normalizado | resultados (sem usuário) | Não |
| `uso_psn` | janela de 15 min | chamadas de todas as instâncias | Não |
| `cache_psn_conta` | conta + tipo | biblioteca, totais, horas, avatares, validade | Sim |
| `passos` | conta + jogo | passo atual e últimos feitos | Sim |
| `platinas` | conta + jogo | data da platina, quando foi celebrada | Sim |
| `perfis` | conta | foto, fundo, último nível visto, Quase lá da semana | Sim |

Excluir a conta apaga tudo que é pessoal.

### Custo da IA

| Ação | Chamadas à IA |
|---|---|
| Abrir Roteiro de jogo que já tem roteiro (gerado por qualquer conta) | 0 |
| Abrir Roteiro de jogo sem roteiro | 1 (conta como "roteiro novo") |
| Abrir Agora com passo salvo | 0 |
| Abrir Agora pela 1ª vez no jogo, ou com troféus novos | 1 |
| Marcar como feito | 1 |
| Pergunta ao Especialista | 1 |
| Busca, metadados, tema, nível, perfil, celebração | 0 |

- **Limite por conta:** 40 chamadas por dia (já existe: `RP_LIMITE_IA_POR_DIA`). Dessas, no máximo 5 roteiros novos por dia. Continuam 10/min no Próximo passo e 5/min no Roteiro. Roteiro salvo não gasta cota.
- **Quem usa:** a IA segue restrita aos e-mails de `RP_IA_EMAILS` (hoje, só a conta do André).
- **Tamanho estimado, a medir:** Roteiro com 2 a 5 mil tokens de entrada (lista de troféus + esquema) e 1 a 2 mil de saída (máximo 10 mil). Próximo passo com 2 a 5 mil de entrada e 300 a 500 de saída (máximo 4 mil). O log passa a registrar tokens de entrada e saída de cada chamada, sem o conteúdo, para calcular o custo real com o preço do modelo no painel do provedor.
- **Efeito:** o Roteiro passa de 1 chamada por conta por jogo para 1 chamada por jogo. O Agora deixa de gastar a cada abertura.

## Histórias

- Como jogador, quero ver quais jogos estão mais perto da platina para escolher o que fechar agora.
- Como jogador, quero um nível que sobe a cada troféu para sentir que estou avançando.
- Como jogador, quero buscar qualquer jogo para ver os troféus e o roteiro antes de comprar ou começar.
- Como jogador, quero escolher minha foto (avatar da PSN ou arte de um jogo) e um fundo de jogo para o perfil ter a minha cara.
- Como jogador que acabou de platinar, quero uma celebração com a arte do jogo para comemorar o momento.
- Como jogador, quero rever a celebração de qualquer platina minha pela estante.
- Como jogador, quero que o Roteiro abra na hora e que "Marcar como feito" traga um passo novo de verdade.
- Como jogador no celular e no PC, quero ver o mesmo passo, a mesma foto e o mesmo fundo nos dois.

## Critérios de aceite

Testes de API usam provedores falsos de PSN e IA que contam chamadas. Nunca a PSN nem a IA de verdade.

**Metadados e tema**
- [ ] `GET /jogos/{id}` devolve capa, fundo, logo, plataformas, gêneros, paleta e fonte. A 2ª chamada no mesmo jogo, dentro da validade, não chama a PSN.
- [ ] Ao salvar metadados, URL de imagem que não seja `https://` num domínio de imagem da PlayStation é descartada. Teste com `http://`, `https://exemplo.com`, `javascript:`, `data:` e `https://playstation.net.exemplo.com`.
- [ ] A paleta de cada jogo tem contraste de pelo menos 4,5:1 entre `--texto` (`#F4F6FA`) e a cor de fundo do tema. Teste unitário com capa clara, escura e muito saturada.
- [ ] Sem capa, ou com falha ao baixar a imagem, o tema cai no padrão da marca (gradiente atual e Inter Tight), sem erro na tela.
- [ ] Cada grupo de gêneros do catálogo leva à fonte da tabela. Gênero ausente ou desconhecido leva à Inter Tight.
- [ ] As fontes do tema vêm do próprio app (woff2): nenhuma requisição a `fonts.googleapis.com` ou `fonts.gstatic.com` (aba de rede do Playwright). Cada fonte só baixa quando aparece um card que a usa.
- [ ] Em qualquer tema, emblemas de nível e o aviso de perdível usam os tokens da marca (teste de componente com dois temas).

**Cache e limites da PSN**
- [ ] Cada rota da tabela "Rotas novas e alteradas" faz no máximo as chamadas novas à PSN indicadas.
- [ ] Com 250 chamadas na janela de 15 min, a próxima rota que precisaria da PSN devolve o cache vencido com `atualizado_em`, e a tela mostra "Atualizado há …". Sem cache, mostra "A PSN está ocupada. Tente de novo em alguns minutos."
- [ ] Por conta, a 41ª chamada nova à PSN na mesma hora é recusada com 429 e mensagem em português. Dados em cache continuam saindo.
- [ ] As validades da tabela de cache são respeitadas (teste com relógio simulado).
- [ ] O NPSSO nunca aparece em log, resposta ou banco, também nas rotas novas.
- [ ] Nenhuma rota usa `SearchDomain.USERS` nem aceita ID da PSN de outra pessoa.

**Busca**
- [ ] Com 1 caractere, não chama a API. De 2 a 60, chama. O campo não aceita mais de 60.
- [ ] Digitar "elden" letra a letra gera 1 pedido só, 400 ms depois da última tecla (teste com relógio falso).
- [ ] Cada resultado mostra capa, nome e plataformas. Nenhum preço.
- [ ] Jogo que já está na conta mostra "Na sua biblioteca" e abre o Guia com o progresso.
- [ ] O mesmo termo, ignorando maiúsculas e acentos, não chama a PSN de novo por 7 dias, mesmo vindo de outra conta.
- [ ] A 11ª busca no mesmo minuto e a 101ª no dia, pela mesma conta, voltam 429 com mensagem em português.
- [ ] Sem resultado: "Nada encontrado para '…'. Jogos de PS3, Vita e PC não aparecem na busca da PS Store."
- [ ] A tabela `buscas` não tem coluna de usuário, e o termo buscado nunca vai para a IA.
- [ ] Jogo fora da biblioteca: o Guia abre com capa, tema, troféus (todos não conquistados) e Roteiro. Sem troféus na PSN, mostra "A PSN ainda não liberou a lista de troféus desse jogo." e a aba Roteiro fica desabilitada com o mesmo motivo.
- [ ] Na aba Agora de jogo fora da biblioteca, "Por onde começar" mostra a etapa 1 do roteiro sem nova chamada à IA.
- [ ] `/jogo/?id=` de jogo fora da biblioteca nunca mostra o primeiro jogo da lista no lugar.

**Guia: Roteiro e Próximo passo**
- [ ] Tempo esgotado no navegador mostra "Demorou mais que o normal para responder. Tente de novo em instantes." e nunca texto em inglês (teste simulando `TimeoutError`; já corrigido, o teste impede a volta do bug).
- [ ] Roteiro: a 2ª abertura do mesmo jogo, por qualquer conta, não chama a IA e não gasta cota.
- [ ] Roteiro: o texto enviado à IA não tem `conquistado` nem progresso de ninguém.
- [ ] Roteiro: com a lista de troféus do jogo diferente (hash novo), a próxima abertura gera outro.
- [ ] Roteiro novo: a 6ª geração no dia pela mesma conta volta 429 com "Você já montou 5 roteiros novos hoje. Os que já estão prontos continuam abrindo."
- [ ] Agora: abrir a aba com passo salvo não chama a IA. Com troféus novos desde o passo salvo, chama 1 vez.
- [ ] Marcar como feito: o pedido leva o título do passo, e o texto enviado à IA traz esse título na lista de passos feitos, dentro de `<dados>`.
- [ ] Marcar como feito: o passo salvo no servidor passa a ser o novo, e o card troca com a animação "rota andando".
- [ ] O Início mostra o último passo salvo no servidor, igual no celular e no PC da mesma conta.
- [ ] Erro de crédito ou cota do provedor: o log registra o motivo "sem crédito"; a tela mostra "O Especialista está fora do ar agora. O roteiro salvo continua aqui."; nenhum nome de provedor ou código aparece.
- [ ] Cada chamada à IA registra no log tokens de entrada e saída, modelo e rota, sem o conteúdo.

**Celebração**
- [ ] O texto "Ver a prévia da celebração da platina" não existe no build do site (`apps/web/out`) nem no do app de PC (busca de texto nos arquivos gerados).
- [ ] `/platina/` sem `id` leva ao Perfil. Com `id` de jogo não platinado pela conta, mostra "Esse jogo ainda não foi platinado." e o botão "Abrir o guia". "Lâmina do Norte" só aparece no modo demonstração.
- [ ] Platina nova desde a última visita abre a celebração uma vez. Voltar ao Início não abre de novo, nem em outro aparelho da mesma conta.
- [ ] No primeiro acesso depois da entrega, nenhuma celebração abre sozinha, e todas as platinas existentes ficam como celebradas.
- [ ] Tocar num card da estante abre a celebração daquele jogo.
- [ ] A celebração mostra a imagem do jogo ao fundo, o nome na fonte do tema e as cores do tema. O diamante usa o gradiente platina da marca.
- [ ] A sequência da skill `rota-animacoes` se mantém (quadros em 0, 150, 400, 600, 900 e 1400 ms), mais a imagem de fundo com `scale` de 1 para 1,06 em 1,2 s. Só `transform` e `opacity`; no trace, nenhum "Layout" e nenhum quadro acima de 50 ms.
- [ ] Com movimento reduzido: estado final direto, imagem e raios parados.
- [ ] "X h jogadas" só aparece com dado do `title_stats`. O texto "até platinar" não existe.
- [ ] Celebração automática mostra "Nª platina sua" com N igual ao total de platinas da conta. Com 2 novas, a mais antiga mostra N − 1 e a mais nova, N. Na manual, "Platinado em mm/aaaa" quando a data estiver no banco; sem data, a linha some.
- [ ] Na estante, cada card tem imagem, cor e fonte do jogo, com camada escura de pelo menos 70% de opacidade sob o texto (conferir no CSS).

**Perfil e gamificação**
- [ ] O seletor de foto lista o avatar da PSN (quando existir) e as artes dos jogos da biblioteca. A foto escolhida aparece no Perfil depois de recarregar e em outro aparelho.
- [ ] Sem avatar da PSN e sem escolha, ficam as iniciais.
- [ ] O seletor de fundo mostra a prévia. "Salvar" grava; "Remover fundo" volta ao padrão.
- [ ] `PUT /eu/aparencia` com campo `url`, ou com jogo ou papel que o servidor não conhece, volta 422.
- [ ] O texto do Perfil sobre o fundo fica numa camada escura de pelo menos 70% de opacidade e passa na checagem de contraste AA do axe.
- [ ] XP: (bronze, prata, ouro, platina) = (10, 2, 1, 0) dá 300; (0, 0, 0, 1) dá 300; (0, 0, 0, 0) dá 0.
- [ ] Nível: 0 XP → 1; 99 → 1; 100 → 2; 4.499 → 9; 4.500 → 10; 122.500 → 50. Faixas: nível 9 → Pedra bruta; 10 → Lapidada; 25 → Facetada; 50 → Diamante.
- [ ] A barra mostra "Faltam N XP para o nível X" com N certo. Com movimento reduzido, nasce no valor final.
- [ ] Subiu de nível desde a última visita: a animação curta toca uma vez; recarregar não repete.
- [ ] Quase lá: só jogos com platina e não platinados; ordem por menos troféus faltando e, no empate, maior porcentagem; 3 itens no celular e 5 no desktop; cada item mostra "Faltam N troféus para a platina" e abre o Guia.
- [ ] Sem jogo que entre no Quase lá, a seção não aparece (nada de card vazio).
- [ ] Com 7 platinas, a próxima conquista mostra "Mais 3 platinas e você chega a 10".
- [ ] Horas: até 8 jogos de PS4 e PS5, os com mais horas. Se a PSN não devolver horas, a seção some com "A PSN não liberou suas horas de jogo."

**Telas, acessibilidade e segurança**
- [ ] Início, Busca, Guia (jogo da biblioteca e de fora), Perfil, seletor de foto e fundo e Celebração: sem rolagem horizontal, texto cortado ou sobreposição em 390×844 e 1440×900 (capturas do Playwright).
- [ ] As capas reservam o espaço antes de carregar (proporção fixa): CLS abaixo de 0,1 no Início e no Perfil.
- [ ] O Início no celular baixa no máximo 2 MB de imagem na primeira visita (aba de rede).
- [ ] Imagem com o nome do jogo ao lado tem `alt=""`. Imagem sozinha tem o nome do jogo no `alt`. A foto do perfil tem `alt="Sua foto de perfil"`.
- [ ] Os seletores de foto e fundo funcionam só com teclado (setas e Enter, foco visível), como grupo de opções com rótulo. Alvos de toque de pelo menos 44 px.
- [ ] O leitor de tela anuncia o número de resultados da busca ("12 jogos encontrados").
- [ ] A fonte do tema aparece só no nome do jogo, em 24 px ou mais. Textos de apoio em Inter.
- [ ] A CSP do site (`apps/web/vercel.json`) e a do app de PC (`apps/desktop/src/protocolo.ts`) liberam em `img-src` só os domínios de imagem da PlayStation confirmados, e `font-src` continua só no próprio app. A mudança passa pelo agente `seguranca`.
- [ ] Imagens externas carregam com `referrerpolicy="no-referrer"`.
- [ ] Excluir a conta apaga perfil, passos, platinas e caches pessoais.
- [ ] No modo demonstração (sem servidor), as telas funcionam com dados e imagens de exemplo genéricas, sem chamar a PSN.

## Fora do escopo

- Upload de foto própria (depende da pergunta 1).
- Perfil público, ranking e compartilhar o card da platina.
- Conquista de franquia completa: a PSN não agrupa jogos por franquia.
- XP por ações no app, sequência de dias e desafios semanais.
- Busca de jogos de PS3, Vita e PC, e de DLC (`SearchDomain.ADD_ONS`).
- Preço e link de compra na PS Store.
- Vídeos e fundos animados vindos da loja.
- Proxy ou redimensionamento próprio de imagens.
- Fontes oficiais dos jogos.
- Plano Pro e cobrança.
- Aviso de platina nova fora do app (push, e-mail).
- Mais de 20 resultados por busca.

## Riscos e dúvidas

- **API da PSN muda.** A busca da PSNAWP usa uma consulta do app PlayStation para Android, com hash e versão fixos. Se a Sony mudar, a busca para. A documentação de uma das classes de busca da PSNAWP já traz o aviso "It does not work as of now". Defesa: busca atrás do provedor trocável; se falhar, o campo mostra "Busca fora do ar" e o resto do app segue.
- **Formato de `get_details()` não está documentado.** A documentação aponta só um JSON de exemplo externo. Antes de construir, fazer 1 chamada real e confirmar gêneros e mídias. Os nomes de papel das mídias (`BACKGROUND` etc.) também vêm de respostas reais: a documentação só diz que `role` é texto. Papel desconhecido não pode quebrar a tela.
- **Troféus de jogo fora da biblioteca.** A documentação da PSNAWP avisa que a PSN só devolve o ID de troféus do jogo para uma conta que já jogou. Alguns jogos vão ficar sem troféus nem roteiro. Se a conta do servidor virar uma conta dedicada e vazia (pergunta 2), a 3ª tentativa deixa de ajudar.
- **Ligar a biblioteca à PS Store** é por nome, e pelo title_id quando o `title_stats` trouxer. Remasters e edições podem trazer a arte errada. Na dúvida, fica só o ícone de troféus.
- **Idioma da loja.** A busca da PSNAWP pede nomes em `en-US`. Nomes podem vir em inglês. Tentar `BR` / `pt-BR` no `get_details()`; se não der, aceitar.
- **Horas.** `title_stats` só traz PS4 e PS5 e pode não vir conforme a privacidade do perfil. "Horas até platinar" não existe na PSN.
- **Volume na conta PSN pessoal.** A documentação da PSNAWP avisa que uso excessivo pode levar a banimento temporário ou permanente da conta e sugere uma conta dedicada. O limite padrão é 1 chamada a cada 3 s por processo, mas cada instância da Vercel tem o seu: daí o contador global. Cada instância nova também autentica de novo com o NPSSO; o agente `seguranca` avalia guardar o `token_response` da PSNAWP (é segredo: só cifrado). Estimativa por visita: conta nova, umas 5 chamadas; jogo da biblioteca aberto, 2; jogo buscado sem cache, umas 5. Com o cadastro fechado (só convidados), fica longe do teto. Ver pergunta 2.
- **NPSSO vence** por volta de 20/02/2027. Com mais telas dependendo da PSN, o vencimento afeta mais coisas; o cache vencido segura o básico.
- **Latência.** 1 chamada a cada 3 s deixa lenta uma tela sem cache. Daí o máximo de 2 chamadas novas por rota.
- **Direitos de imagem da PS Store.** Capas, fundos, logos e ícones são da Sony e das editoras. Usamos só as URLs que a PlayStation serve, sem guardar cópia (a imagem baixada para a paleta é descartada), sem alterar além de recorte e camada escura, e sem usar em divulgação do Rota. Sites de troféus como o PSNProfiles exibem a mesma arte, mas isso não é autorização. Antes do lançamento público: revisar os termos da PlayStation e ter um canal para pedido de remoção. Logo do jogo só junto do nome, nunca como marca do Rota. Isto não é parecer jurídico.
- **Fontes.** Só OFL, com o arquivo de licença no pacote. Nada de fontes oficiais dos jogos.
- **Guias de terceiros.** O roteiro continua escrito pela IA a partir da lista de troféus. O prompt ganha a regra "não reproduza textos de guias de terceiros". Nada copiado de PSNProfiles, PowerPyx etc.
- **Custo da IA.** Cai com o roteiro por jogo e o passo salvo. O risco novo é a busca: alguém pode pedir roteiros de muitos jogos. Daí o teto de 5 roteiros novos por conta por dia. O Especialista ainda depende de crédito no provedor; a causa do erro do Próximo passo está em investigação (provável falta de crédito na OpenAI), e crédito é assunto do André, tratado à parte.
- **Injeção de prompt.** Nomes e descrições de troféus vão para a IA dentro de `<dados>`, como hoje. O termo da busca e os textos da loja não vão para a IA.
- **Segurança das imagens.** O cliente não manda URL. O servidor só baixa imagem (para a paleta) de domínios da PlayStation, por HTTPS, com tempo-limite de 5 s, no máximo 5 MB e sem seguir redirecionamento para outro domínio (contra SSRF). A CSP já libera `image.api.playstation.com` e `psnobj.prod.dl.playstation.net`. Os avatares da PSN podem vir de outro host: confirmar numa resposta real e acrescentar só o host exato.
- **Imagens pesadas no celular.** Fundos da loja podem ter vários MB. Testar se o CDN aceita pedir largura menor pela URL. Se não aceitar, os cards usam capa ou ícone e a imagem grande fica só no fundo do Perfil e na celebração.
- **Foto de outra pessoa.** A ID da PSN ainda não tem prova de dono (PRD de login). Com o avatar da PSN, alguém pode exibir a foto de outra pessoa no próprio perfil. Hoje o perfil só é visto pelo dono; antes de perfil público, exigir a verificação.
- **LGPD.** Dados pessoais novos: escolha de foto e fundo, horas por jogo, datas de platina, passos feitos e nível. Tudo é apagado ao excluir a conta. A busca não fica ligada à conta. As imagens carregam direto do CDN da PlayStation, que vê o IP de quem abre: isso entra na política de privacidade antes do lançamento público.
- **Acessibilidade.** Fontes de tema podem ser difíceis de ler: por isso só em títulos grandes. Contraste sobre imagem garantido pela camada escura. Movimento reduzido respeitado. Nada pisca mais de 3 vezes por segundo.
- **Tamanho da função na Vercel.** Extrair a paleta pede uma biblioteca de imagem no servidor (como a Pillow). Conferir se a função continua dentro do limite.
- **Banco.** Sem Alembic, só tabelas novas. Mudar tabela existente exige Alembic antes.

Fontes consultadas (documentação da PSNAWP):
- `PSNAWP.game_title`, `search` e limite padrão: https://psnawp.readthedocs.io/en/latest/generated/psnawp_api.psnawp.html
- Aviso de banimento e 300 chamadas a cada 15 min: https://psnawp.readthedocs.io/en/latest/additional_resources/README.html
- `title_stats` (só PS4 em diante), `profile` (avatares), `trophy_summary`: https://psnawp.readthedocs.io/en/latest/psnawp_api.models.html
- Busca em `en-US` por consulta do app Android: https://psnawp.readthedocs.io/en/latest/_modules/psnawp_api/models/search/games_search.html
- Campos da busca (mídia com `role`, `type`, `url`; sem gênero): https://psnawp.readthedocs.io/en/latest/generated/psnawp_api.models.search.games_search_datatypes.html
- `get_details()` e resolução do ID de troféus: https://psnawp.readthedocs.io/en/latest/_modules/psnawp_api/models/game_title.html

## Perguntas para o André

1. ~~**Foto de perfil:**~~ *Respondida em 22/12: escolha entre o avatar da PSN e as artes dos jogos, sem upload.* Upload de foto própria, ou escolha entre o avatar da PSN e artes dos jogos? *Recomendação: escolha (avatar da PSN + artes) nesta entrega.* Upload exige armazenamento de arquivos, moderação de imagem e mais cuidado com a LGPD. Pode vir depois.
2. **Conta PSN do servidor:** criar uma conta PSN só para o Rota e trocar o `RP_PSN_NPSSO` na Vercel? *Recomendação: sim, antes de abrir o cadastro para mais gente.* Hoje é a sua conta pessoal, e a PSNAWP avisa que uso excessivo pode levar a banimento. Você mesmo troca a variável na Vercel; o NPSSO não passa pelo chat.
3. **Quando houver Pro:** busca, tema por jogo e celebração ficam no Grátis? *Recomendação: sim, é o que faz a pessoa voltar.* A "estante animada" que o `produto.md` reserva ao Pro pode ser movimento extra nos cards (brilho contínuo, por exemplo), não o tema em si.

## Decisões tomadas sem ele

- **Metadados vêm da própria PSN**, pela PSNAWP 3.1 que já usamos: `title_stats()`, `search(q, SearchDomain.FULL_GAMES)`, `game_title(...)` com `trophies()` e `get_details()`, `trophy_icon_url` e `profile()`. Sem chave nova nem serviço de terceiros. Motivo: custo zero e nenhuma conta nova.
- **Cache agressivo no banco e limites por conta**, mais um contador global (250 a cada 15 min) e no máximo 2 chamadas novas à PSN por rota. Motivo: o NPSSO é da conta pessoal do André, e o limite da PSNAWP (1 chamada a cada 3 s) vale por processo, não para a Vercel inteira.
- **Tema por jogo:** cores extraídas da capa no servidor, fonte de um catálogo próprio OFL escolhida pelos gêneros da PS Store, e a imagem de fundo do jogo. Tudo guardado numa tabela de metadados por jogo. A fonte do tema só vai nos títulos, para não prejudicar a leitura.
- **Gamificação inicial:** XP por troféu (bronze 15, prata 30, ouro 90, platina 300), barra até o próximo nível, "Quase lá", próxima conquista de quantidade de platinas e horas por jogo.
- **Curva de nível: o nível n começa em 60 × (n − 1)² XP** (no código, `metadados.py`), com as faixas Pedra bruta (até o 9), Lapidada (até o 24), Facetada (até o 49) e Diamante. *Mudou na construção:* a proposta era 50 × n × (n − 1), mas a curva quadrática dá números parecidos no começo e fica mais lenta em contas com centenas de jogos, onde a de cima subiria rápido demais.
- **Nível próprio, não o oficial da PSN.** Motivo: sai de 1 chamada (`trophy_summary`) e pode crescer depois com outras fontes de XP. A tela deixa claro que é o nível do Rota.
- **Roteiro da IA guardado no banco por jogo**, para abrir na hora e não gastar a IA de novo. Ele é gerado sem o progresso de ninguém e serve a todas as contas.
- **Próximo passo guardado no aparelho, por jogo** (`localStorage`), junto com os últimos 8 passos marcados como feitos, que vão para a IA como dado. A IA só é chamada na primeira abertura, ao marcar um passo como feito, ao escolher o capítulo ou ao perguntar. *Mudou na construção:* guardar no servidor fica para quando houver sincronização entre aparelhos.
- **Imagens só de domínios da PlayStation**, validadas no servidor (CSP e validação ao salvar foto e fundo). *Mudou na construção:* o cliente manda a URL escolhida na galeria, e o servidor só aceita https em `image.api.playstation.com` e `*.playstation.net`, sem usuário na URL e sem outra porta.
- **Foto: avatar da PSN + artes dos jogos, sem upload**, até a resposta da pergunta 1.
- **Tudo liberado nos dois planos** até o Pro existir.
- **"h jogadas" no lugar de "h até platinar"**, porque a PSN não dá o segundo.
- **Primeiro acesso não celebra platinas antigas.** Elas continuam disponíveis na estante.
- **`/platina/` vira a celebração de um jogo platinado de verdade**, com `?id=`. Dados fixos só no modo demonstração.
- **Tabelas novas e 3 colunas em `usuarios`** (`avatar_url`, `fundo_url`, `bio`). *Mudou na construção:* sem Alembic, uma migração mínima em `db._migrar()` acrescenta só as colunas que faltam (`ALTER TABLE ... ADD COLUMN`), no SQLite e no Postgres.
- **Busca sem preço**, para não mostrar valor desatualizado nem parecer loja.
- **Platina nova aparece como aviso no Início** ("Platina nova"), que abre a celebração. Não abre sozinha, para não interromper quem só quer ver o próximo passo.
- **Fontes dos temas:** Cinzel (fantasia), Bebas Neue (ação), Special Elite (terror), Russo One (esporte), Fredoka (lúdico), Press Start 2P (retrô), Playfair Display (narrativa) e Inter Tight (padrão). Todas OFL e empacotadas, nunca a fonte oficial do jogo.

## Métrica de sucesso

**30% dos usuários ativos na semana ganham pelo menos 1 troféu num jogo que estava no "Quase lá"**, medido 4 semanas depois da entrega.

Onde medir: no servidor. A tabela `perfis` guarda os jogos mostrados no Quase lá de cada conta naquela semana. Na visita seguinte, a biblioteca guardada no banco diz se a contagem de troféus desses jogos subiu.

Limites de controle (não podem piorar):
- Chamadas à PSN nunca acima de 250 a cada 15 min (contador global).
- Pelo menos 80% das aberturas do Roteiro saem do banco, sem IA.
- Média de no máximo 5 chamadas à IA por usuário ativo por dia.

Com poucos convidados, olhar os números absolutos nas 2 primeiras semanas antes de tirar conclusão.
