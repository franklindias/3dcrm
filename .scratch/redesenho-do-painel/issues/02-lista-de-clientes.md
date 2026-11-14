# 02: Lista de clientes

**What to build:** O dono opera clientes numa lista de painel, e essa lista prova o contrato usado pelas outras seções. Dá para buscar por nome e telefone. A busca vazia mostra a lista da consulta. Os filtros ativos aparecem em chips, e dá para limpar um ou todos. A ordem muda pela coluna pedida. A página tem 20 registros, fica no endereço e mostra “1–20 de N”, com anterior e seguinte. O cabeçalho da tabela permanece na rolagem. A linha abre a ficha. O vazio e o erro ficam dentro da moldura da tabela. Cadastrar e editar abrem um drawer à direita, fechado por Esc, pelo botão fechar e pelo clique fora, sem salvar. O foco fica no drawer. Abaixo de 720 px o drawer ocupa a tela. Salvar atualiza a lista e avisa. Há abas de ativos e arquivados, e um filtro dos aniversariantes dos próximos 7 dias. A ficha tem as abas Dados e Pedidos. Arquivar fica no menu da ficha, com confirmação, e não apaga quem tem histórico.

**Blocked by:** 01 Tipo e casca

**Status:** resolved

- [x] A busca por nome e telefone filtra a lista, e a busca vazia conserva as linhas da consulta
- [x] Os filtros ativos aparecem em chips e dá para limpar um ou todos
- [x] A página tem 20 registros, fica no endereço e mostra “1–20 de N”
- [x] A linha abre a ficha e o cabeçalho da tabela permanece na rolagem
- [x] O vazio e o erro ficam dentro da moldura da tabela
- [x] Cadastrar e editar abrem um drawer que fecha sem salvar e, ao salvar, atualiza a lista
- [x] Abaixo de 720 px o drawer ocupa a tela e o foco permanece nele enquanto está aberto
- [x] Dá para ver ativos, arquivados e os aniversariantes dos próximos 7 dias
- [x] A ficha separa Dados e Pedidos, e a aba fica no endereço
- [x] Arquivar pede confirmação e tira o cliente da venda nova sem apagá-lo

## Comments

Entrou em `integration/redesenho-do-painel` no commit `a054d00`. O contrato da lista está em `lib/list.ts`, com o teste em `list_test.ts`. O erro de leitura ficou desenhado na moldura; uma falha real de banco não foi provocada.
