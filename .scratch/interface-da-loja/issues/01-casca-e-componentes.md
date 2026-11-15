# 01: Casca e componentes

**What to build:** O dono vê a marca 3D CRM na sidebar, o menu na ordem da spec (Visão geral, Pedidos, Orçamentos, Produção, Produtos, Estoque, Clientes, Financeiro, Redes sociais, Configurações), ícone e rótulo em cada item, o atual numa pílula verde-clara e Configurações separada no fim. Abaixo de 720 px a sidebar é gaveta com Esc, toque fora e navegação fechando. Há atalho para o conteúdo. Em toda tela autenticada há busca global, sino com ponto quando há aviso, e avatar com tema e sair. Botão primário verde, chip de estado colorido, cartão com raio e sombra, controle segmentado, drawer já existente, foco visível de 2 px. Entrada e página não encontrada usam a mesma casca sem sidebar de operação.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Sidebar na ordem e nos rótulos da spec, com ícones e pílula no item ativo
- [x] Gaveta abaixo de 720 px fecha com Esc, toque fora e ao escolher seção
- [x] Busca global devolve produto, cliente, pedido e orçamento; vazia mantém a tela; aviso quando não acha
- [x] Sino com ponto quando há itens de Atenção; abre a mesma lista
- [x] Avatar com tema claro, escuro e sair; primeira visita segue o sistema
- [x] Componentes partilhados: cartão, chip, cabeçalho de página, controle segmentado, botão verde
- [ ] Entrar e 404 na casca da spec (ajuste fino de cartão na entrada pendente)