# PRD: guia profundo, pt-BR e layout álbum

## Problema
O guia explicava os troféus de forma rasa, os nomes vinham em inglês e o visual era genérico.

## Requisitos
1. Nome e descrição do troféu vêm da PSN em pt-BR (texto oficial). Sem versão oficial, ficam em inglês. Nunca traduzir.
2. A IA pesquisa primeiro em português; inglês só para o que faltar. Fontes e vídeos em português vêm antes.
3. Roteiro com "O que saber antes", etapas completas e filtro por tipo de troféu.
4. Cada troféu tem uma página: resumo, quando, tempo, dificuldade, estratégia, passo a passo, listas marcáveis, dicas, vídeos e fontes.
5. A página é escrita uma vez por jogo e serve a todas as contas (30 dias).
6. Texto escrito do zero; nenhuma frase copiada de guias de terceiros.

## Decisões tomadas sem ele
- As páginas são escritas quando alguém abre um troféu, em grupos de até 2 da mesma etapa. Escrever o jogo inteiro de uma vez não cabe no tempo do servidor e gastaria o teto mensal com troféus que ninguém abriu.
- Limite de 30 pedidos de páginas novas por dia e por conta. As já escritas não contam.
- Itens marcados nas listas ficam só no aparelho.
- O próximo passo guardado é refeito uma vez, para usar os nomes em português.
