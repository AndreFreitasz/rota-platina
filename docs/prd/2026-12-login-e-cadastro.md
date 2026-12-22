# Login, cadastro e conexão da PSN

Status: pronto para construir
Atualizado em: 21/12/2026

## Problema
Hoje qualquer pessoa abre o app e vê os guias de um jogador fixo ("AndreTeste"). Não há como saber de quem são os troféus, guardar o progresso de cada um nem, no futuro, cobrar o plano Pro. E a API deixa qualquer um consultar qualquer ID da PSN usando a nossa conta dedicada, o que abre espaço para abuso.

## Para quem
Todos os planos. Celular, navegador e app de PC.

## Proposta
Sem sessão, o app mostra só duas telas: **Entrar** e **Criar conta**. Logo depois do cadastro vem **Conectar PSN**, onde a pessoa informa a ID online e o app confere se ela existe e se os troféus estão visíveis. Só então Início, Guia e Perfil abrem, sempre com os troféus dessa ID.

## Histórias
- Como jogador novo, quero criar uma conta com nome, e-mail e senha para começar a seguir meus guias.
- Como jogador, quero informar minha ID da PSN uma vez para o app ler meus troféus sozinho.
- Como jogador que voltou, quero entrar com e-mail e senha e continuar de onde parei, sem entrar de novo a cada vez (sessão de 30 dias).
- Como jogador, quero sair da conta e excluir a conta com meus dados.

## Critérios de aceite
- [ ] Sem sessão, qualquer página do app leva para Entrar. Nenhum guia, troféu ou próximo passo aparece.
- [ ] Criar conta pede nome (1–40), e-mail válido e senha (8–128). E-mail repetido mostra "Já existe uma conta com esse e-mail."
- [ ] Entrar com dado errado mostra sempre "E-mail ou senha incorretos.", sem dizer qual dos dois.
- [ ] Depois de criar a conta, o app vai para Conectar PSN. Sem a ID conectada, Início, Guia e Perfil levam para lá.
- [ ] Conectar PSN recusa formato inválido na hora e, para ID inexistente ou com troféus privados, explica como deixar os troféus visíveis.
- [ ] Com sessão e PSN conectada, Entrar e Criar conta levam para Início.
- [ ] Início, Guia e Perfil usam o nome e os jogos da conta, não dados fixos.
- [ ] Sair encerra a sessão no servidor (o token antigo deixa de funcionar).
- [ ] Excluir conta pede a senha e apaga a conta e as sessões.
- [ ] A API não tem mais rotas que aceitem uma ID da PSN qualquer: tudo sai de `/eu`, da conta logada.
- [ ] Limites: Entrar 5/min e 30/h por IP; Criar conta 3/min e 20/h por IP.
- [ ] Senhas guardadas só como hash Argon2id; tokens de sessão guardados só como SHA-256.
- [ ] Sem servidor configurado (modo demonstração), as telas funcionam com uma conta local de exemplo, avisando que é demonstração.
- [ ] Telas no padrão da marca, no celular (390×844) e no desktop (1440×900), com movimento reduzido respeitado.

## Fora do escopo
- Confirmação de e-mail e "esqueci minha senha" (precisam de serviço de envio de e-mail). Próxima etapa.
- Entrar com Google.
- Provar que a ID da PSN é mesmo da pessoa.
- Plano Pro, pagamento e limites do plano Grátis.

## Riscos e dúvidas
- **ID da PSN sem prova de dono:** qualquer um pode conectar a ID de outra pessoa. Os troféus já são públicos, então o risco hoje é baixo. Antes de ranking ou conquistas públicas, verificar pedindo um código no "Sobre mim" do perfil PSN.
- **Senha esquecida:** sem e-mail, quem esquecer a senha perde a conta. Aceitável só até o lançamento público.
- **Força bruta distribuída:** o limite é por IP. Depois, somar limite por conta e atraso progressivo.
- **E-mail repetido revela que a conta existe:** troca consciente por uma mensagem clara no cadastro. Os limites reduzem varredura.
- **Token no navegador:** fica no `localStorage`, exposto a XSS. A CSP do app de PC e o React (sem HTML cru) reduzem o risco. Na versão web pública, avaliar cookie `HttpOnly` com API e site no mesmo domínio.
- **LGPD:** coletamos nome, e-mail e ID da PSN. Antes do lançamento público, publicar termos de uso e política de privacidade.

## Perguntas para o André
Nenhuma pendente. Respondidas em 21/12: login por e-mail e senha; ID da PSN logo após o cadastro; e-mails para depois.

## Decisões tomadas sem ele
- **Banco:** SQLite no desenvolvimento e Postgres em produção (`RP_DATABASE_URL`). Simples agora e sem migração de código depois.
- **Sessão:** token aleatório (não JWT), revogável ao sair, com 30 dias de validade.
- **ID da PSN obrigatória:** o app inteiro depende dos troféus, então não tem "pular". Dá para trocar depois no Perfil.
- **Excluir conta já nesta entrega:** é direito do titular pela LGPD e custa pouco.

## Métrica de sucesso
Mais de 80% de quem cria conta conecta a PSN em seguida (cadastro → Conectar PSN concluído), medido no servidor.
