Status: ready-for-agent

# Spec: interface da loja

## Problem Statement

Quem abre a loja vê seções com o mesmo fio e o mesmo título, sem um acabamento comum de cartão, chip, faixa de números e gráfico. A visão geral não mostra o mês do jeito que a operação pede. As outras telas não compartilham os mesmos componentes, então cada seção parece um formulário solto.

## Solution

A referência vale como acabamento, componentes e padrões. A visão geral é a única tela cujo miolo segue o desenho enviado: mês, quatro números, gráfico, fila, pedidos recentes, atenção e aniversariantes. Todas as outras telas são refeitas com a mesma casca e os mesmos componentes, cada uma no serviço que já presta. Orçamento continua em Orçamentos. Pedido continua a lista e a ficha da venda. Produção continua a fila. Preço, estoque, pagamento, gasto e Zernio continuam com as regras já aceitas.

## User Stories

1. Como dono, quero a marca 3D CRM no topo da sidebar, para que a casca seja a deste sistema.
2. Como dono, quero a sidebar na ordem Visão geral, Pedidos, Orçamentos, Produção, Produtos, Estoque, Clientes, Financeiro, Redes sociais e Configurações, para que o mesmo menu sirva em todas as telas.
3. Como dono, quero cada item com ícone e rótulo, e o item atual numa pílula verde-clara, para que eu saiba a seção sem ler só o texto.
4. Como dono, quero Configurações separada no fim da sidebar, para que o ajuste da loja não se misture com o movimento do dia.
5. Como dono, quero os endereços atuais, para que um link já gravado abra a mesma seção.
6. Como dono, quero a sidebar como gaveta abaixo de 720 px, para que o celular da oficina continue usável.
7. Como dono, quero fechar essa gaveta pela tecla Esc, pelo toque fora e ao escolher uma seção, para que eu volte ao conteúdo.
8. Como dono, quero um atalho para o conteúdo, para que eu pule a sidebar.
9. Como dono, quero em toda tela autenticada a busca no topo, o sino e a inicial de quem entrou, para que a casca não mude de seção para seção.
10. Como dono, quero buscar produto, cliente, pedido ou orçamento, para que eu ache um registro sem escolher a seção antes.
11. Como dono, quero a busca vazia devolvendo a tela em que eu estava, para que apagar o texto não esconda o trabalho.
12. Como dono, quero o resultado com nome e tipo, abrindo a ficha, para que eu distinga o cliente do pedido.
13. Como dono, quero um aviso quando a busca não acha, para que o silêncio não pareça falha.
14. Como dono, quero o sino com um ponto quando existe aviso, abrindo a mesma lista do cartão Atenção, para que a pendência tenha um lugar só.
15. Como dono, quero no avatar o tema claro, o tema escuro e sair, para que a troca de tema não peça um segundo controle no topo.
16. Como dono, quero a primeira visita no tema do sistema e a escolha gravada neste navegador, para que a tela não pisque.
17. Como dono, quero o tema escuro com os mesmos componentes, para que cartão, chip e gráfico continuem legíveis.
18. Como dono, quero foco visível de 2 px e o movimento respeitando a preferência de reduzir movimento, para que eu use o teclado e o gráfico fique parado quando eu peço.
19. Como dono, quero o botão de criar sempre verde, com o verbo da ação, para que Novo pedido, Novo orçamento e Salvar sejam a mesma peça.
20. Como dono, quero estado sempre num chip colorido, uma cor por estado que já existe, para que Pronto e Aguardando não dependam só da palavra.
21. Como dono, quero o conteúdo de toda seção dentro de cartão branco, com o mesmo raio e a mesma sombra, para que lista, ficha e formulário tenham o mesmo acabamento.
22. Como dono, quero o vazio dentro do cartão, com o próximo passo, para que a seção vazia continue parecendo a seção.
23. Como dono, quero o erro de leitura no próprio cartão, dizendo o que falhou e o que fazer, para que a tela não finja estar vazia.
24. Como dono, quero o cabeçalho de página com título, o filtro daquela seção e a ação primária, para que Pedidos, Produtos e Clientes obedeçam ao mesmo padrão.
25. Como dono, quero o filtro frequente como controle segmentado, para que abas e períodos sejam a mesma peça.
26. Como dono, quero a faixa de números quando a seção já tem totais, no cartão de ícone, valor e variação, para que o resumo fique acima da lista.
27. Como dono, quero a variação só quando existe janela anterior, omitida quando o anterior é zero, para que o cartão não invente porcentagem.
28. Como dono, quero série no tempo no cartão de gráfico, com legenda, resumo textual e valor do ponto, para que Financeiro e Métricas desenhem como a visão geral.
29. Como dono, quero formulário curto num drawer com o mesmo cartão e os mesmos botões, para que eu lance o registro sem perder a lista.
30. Como dono, quero fechar o drawer por Esc, pelo botão fechar e pelo clique fora, sem salvar, para que o gesto seja o mesmo em todas as seções.
31. Como dono, quero o drawer em tela cheia abaixo de 720 px, para que o formulário caiba no celular.
32. Como dono, quero registro longo em página, com o controle segmentado no lugar das abas, para que a ficha use o mesmo filtro visual da lista.
33. Como dono, na visão geral, quero o título, o mês e Novo pedido no topo, como no desenho enviado, para que essa tela seja a referência literal.
34. Como dono, quero abrir no mês corrente, no calendário de São Paulo, e poder escolher outro mês, para que o caixa nasça no mês da loja.
35. Como dono, quero quatro cartões iguais: Vendido, Recebido, A receber e Gastos, com valor, variação contra o mês anterior e a linha dos dias, para que a faixa seja a do desenho.
36. Como dono, quero a linha de A receber na cor de atenção e as outras na cor de venda, para que o saldo em aberto se distinga.
37. Como dono, quero o gráfico Visão financeira com vendido e gastos, um ponto por dia do mês, inclusive o dia zerado, para que o eixo bata com o mês.
38. Como dono, quero a fila com a peça, a quantidade e o chip aguardando, produzindo ou pronto, e Ver fila abrindo Produção, para que o cartão seja a fila curta do desenho.
39. Como dono, quero os pedidos recentes em tabela, com número, cliente, data, total e chip de estado, e Ver todos abrindo Pedidos, para que a tabela curta leve à seção.
40. Como dono, quero o chip Aguardando pagamento quando o pedido está na fila e o recebido não cobre o total, para que a pendência de caixa apareça na linha.
41. Como dono, quero os outros chips como Em produção, Pronto, Entregue, Rascunho ou Confirmado, para que o estado mostrado seja o que o pedido já tem.
42. Como dono, quero o cartão Atenção com pedido na fila sem pagamento, produto com custo desatualizado, filamento com saldo negativo, insumo abaixo do mínimo e prateleira abaixo do mínimo, para que o desenho tenha as pendências que a loja já calcula.
43. Como dono, quero cada linha do Atenção abrindo a lista filtrada, e Resolver tudo abrindo a mesma lista do sino, para que resolver seja ir ao registro.
44. Como dono, quero os aniversariantes dos próximos 7 dias, com a ficha ao clicar e Ver todos abrindo Clientes nesse filtro, para que o cartão seja o do desenho.
45. Como dono, quero um mês sem venda com zero nos quatro cartões e o gráfico no eixo, para que a ausência não pareça erro.
46. Como dono, em Pedidos, quero a lista refeita no cabeçalho de página, no cartão de tabela e no chip de estado, para que a venda use o acabamento comum.
47. Como dono, quero filtrar pedido por rascunho, confirmado, pronto, entregue e cancelado no controle segmentado, para que o filtro seja o da própria seção.
48. Como dono, quero a faixa com a quantidade e o total do que a lista está mostrando, para que o resumo saia dos pedidos já lidos.
49. Como dono, quero a linha abrindo a ficha, para que o número não seja o único caminho.
50. Como dono, quero Novo pedido no botão verde, para que criar venda seja a ação primária da seção.
51. Como dono, na ficha do pedido, quero cabeçalho com o número, o cliente e o chip de estado, e cartões para itens, pagamento, produção e arquivos, para que a ficha seja a mesma linguagem da lista.
52. Como dono, quero confirmar, entregar e cancelar no cabeçalho da ficha, com confirmação no cancelamento, para que a ação grave continue no domínio que já existe.
53. Como dono, quero lançar pagamento num drawer, para que o histórico de pagamentos continue no cartão.
54. Como dono, quero criar pedido em página de cartões, para que cliente, linhas e desconto caibam no formulário longo.
55. Como dono, em Orçamentos, quero a mesma lista em cartão, com filtro aguardando, aceito e recusado, para que a proposta não seja desenhada como coluna de Pedidos.
56. Como dono, quero buscar orçamento pelo cliente e abrir a ficha pela linha, para que a seção continue o arquivo da proposta.
57. Como dono, quero Novo orçamento no botão verde e a criação em página de cartões, para que as linhas tenham formulário de verdade.
58. Como dono, na ficha, quero cartões de itens e de situação, e editar só enquanto aguarda, para que aceito e recusado permaneçam como foram enviados.
59. Como dono, quero aceitar e recusar na ficha do orçamento aguardando, para que a lista não aceite proposta sozinha.
60. Como dono, em Produção, quero a fila em colunas Aguardando, Produzindo e Pronto, no cartão de coluna, para que a fila use o componente de sequência sem copiar outra tela.
61. Como dono, quero em cada cartão da fila a peça, a quantidade, o pedido e o chip, para que a linha se leia como as outras listas.
62. Como dono, quero a parcela de linhas prontas ou atendidas pela prateleira na coluna Produzindo, para que o andamento seja conta das linhas que já existem.
63. Como dono, quero começar, concluir e registrar falha no drawer, para que a passagem de estado continue na fila.
64. Como dono, quero enviar várias linhas pela seleção, na barra da coluna Aguardando, para que o envio em grupo permaneça.
65. Como dono, quero a reposição num cartão à parte na mesma página, para que a produção sem cliente não entre na fila do pedido.
66. Como dono, em Produtos, quero cabeçalho, controle À venda, Sob encomenda e Arquivados, e a tabela em cartão, para que o catálogo siga o padrão da lista.
67. Como dono, quero buscar por nome e ver o chip de custo desatualizado na linha, para que o aviso da visão geral tenha o mesmo sinal aqui.
68. Como dono, quero Novo produto no botão verde e a ficha em Composição, Preço, Arquivos e Prateleira, para que o registro longo use o controle segmentado.
69. Como dono, quero calcular e ajustar o preço base no cartão Preço, para que a memória continue a regra atual.
70. Como dono, quero a prateleira só no produto à venda, e o ajuste num drawer, para que sob encomenda continue sem saldo de prateleira.
71. Como dono, em Estoque, quero Filamento e Insumo no controle segmentado, cada um num cartão de tabela, para que os dois materiais sejam uma seção com o mesmo acabamento.
72. Como dono, quero saldo, média e mínimo nessa tabela, e a linha abaixo do mínimo no chip de atenção, para que o aviso do painel apareça na própria lista.
73. Como dono, quero compra e ajuste de filamento, e compra, ajuste e mínimo de insumo, em drawers, para que a tabela fique na página.
74. Como dono, em Clientes, quero a tabela em cartão, busca por nome e telefone, e o controle de ativos, arquivados e aniversariantes dos próximos 7 dias, para que o cartão da visão geral abra esta lista.
75. Como dono, quero cadastrar e editar cliente num drawer, para que nome, telefone e aniversário não ocupem a lista.
76. Como dono, na ficha, quero cartões de dados e de pedidos, e arquivar no menu da ficha, para que o histórico fique separado do cadastro.
77. Como dono, em Financeiro, quero o mês, a faixa de gastos e o gráfico diário no mesmo cartão de gráfico da visão geral, para que a série de gastos tenha um desenho só.
78. Como dono, quero filtrar por categoria no controle segmentado, com o gráfico e a lista mudando juntos, para que aluguel, compra e marketing tenham corte.
79. Como dono, quero compra de filamento, compra de insumo e gasto avulso na mesma tabela, para que o gráfico tenha uma origem só.
80. Como dono, quero lançar gasto avulso num drawer, para que valor, data e categoria entrem sem sair da lista.
81. Como dono, em Redes sociais, quero Publicar, Contas e Métricas no controle segmentado, cada parte num cartão, para que compor, conectar e ler usem o mesmo padrão.
82. Como dono, quero publicar ou agendar no cartão Publicar, para que o composer seja o conteúdo daquela parte.
83. Como dono, quero conectar Instagram, TikTok, Meta Ads e TikTok Ads no cartão Contas, com a frase do que falta, para que zero não pareça medição.
84. Como dono, quero o gráfico de métrica só com pontos já guardados, e só a partir de dois pontos, para que abrir a seção não chame a Zernio.
85. Como dono, em Configurações, quero Loja e Impressoras no controle segmentado, os parâmetros num cartão e cada impressora na tabela, para que o ajuste use o mesmo acabamento.
86. Como dono, quero cadastrar impressora num drawer, para que a lista de máquinas permaneça na página.
87. Como dono, quero entrar numa tela com a mesma marca, o mesmo fundo e o mesmo botão, sem sidebar, para que o acesso já pertença à casca.
88. Como dono, quero a página não encontrada nessa mesma casca, para que um endereço errado não volte ao visual antigo.
89. Como dono, quero dinheiro, grama e quantidade com algarismos tabulares, para que as colunas alinhem em todas as telas.
90. Como dono, quero frase curta, verbo na ação, aviso no particípio, vazio com o próximo passo e erro com o que fazer, para que o texto seja o mesmo em todas as seções.
91. Como dono, quero todo gráfico pela mesma biblioteca JavaScript, para que a linha do cartão, a visão financeira, Financeiro e Métricas sejam uma peça só.

## Implementation Decisions

- Esta spec decide acabamento, componentes e a recomposição de cada tela. A regra de produto continua a dos ADRs e do glossário. Preço sugerido, preço base, média do filamento, prateleira, fila, entrega, pagamento, gasto e Zernio não ganham outra fórmula nem outro estado.
- A referência visual substitui a lei de `docs/design.md` no acabamento: cartão com raio grande e sombra suave, chip colorido, faixa de números, gráfico e controle segmentado. O documento de interface passa a descrever estes componentes. O tipo continua IBM Plex Sans na interface e IBM Plex Mono no dinheiro de tabela. O título de página fica por volta de 28 px. O número da faixa usa a sans com algarismos tabulares.
- A marca na tela é 3D CRM. O nome de exemplo da referência não entra no produto.
- Os rótulos da sidebar são os da casca da referência. Os endereços permanecem: Visão geral em `/painel`, Financeiro em `/gastos`, Redes sociais em `/redes`, Configurações em `/ajustes`.
- O conjunto de componentes, usado em todas as telas, é este: casca (sidebar, busca, sino, avatar), cabeçalho de página (título, controle segmentado, botão verde), cartão de número (ícone, rótulo, valor, variação, linha), cartão de gráfico, cartão de tabela, cartão de aviso, cartão de lista curta, cartão de registro, coluna, chip de estado, drawer e estado vazio dentro do cartão. Botão primário é verde. Atenção é âmbar. Cada estado que o domínio já tem ganha uma cor estável de chip.
- A visão geral é a única tela copiada da referência. O miolo é o mês, os quatro cartões, o gráfico Visão financeira, a fila curta, os pedidos recentes, Atenção e aniversariantes. O título, o mês e Novo pedido ficam no topo.
- A outra referência não desenha Pedidos. Ela só mostra peças: faixa de números, controle segmentado, chip, cartão com meta, coluna com cabeçalho colorido e barra de progresso. Pedidos continua a lista da venda, com os estados que já tem. Orçamento não entra nessa lista.
- A coluna é o componente da fila. Produção usa três colunas: Aguardando, Produzindo e Pronto. A barra nessa coluna é a parcela de linhas prontas ou atendidas pela prateleira. Reposição fica num cartão na mesma página, fora das colunas.
- As listas (Pedidos, Orçamentos, Produtos, Estoque, Clientes, Financeiro) usam cabeçalho de página, controle segmentado com os filtros que a seção já pede, e tabela dentro de cartão. A faixa de números dessa lista resume o que a própria lista está mostrando. Não cria janela de 7, 30 ou 90 dias.
- As fichas (produto, orçamento, pedido, cliente) usam cabeçalho com chip e um cartão por bloco. O controle segmentado troca o bloco e o endereço guarda a parte aberta. Criar produto, orçamento e pedido continua em página, porque as linhas não cabem num drawer. O formulário dessa página é uma pilha dos mesmos cartões.
- Drawer à direita para o formulário curto: cliente, gasto avulso, impressora, compra e ajuste de filamento, compra, ajuste e mínimo de insumo, pagamento, ajuste e mínimo de prateleira, começar, concluir e falha da fila, reposição. Esc, fechar e clique fora dispensam sem salvar.
- O mês da visão geral e de Financeiro é um mês de calendário em São Paulo. O padrão é o mês corrente. Vendido, recebido, a receber e gastos usam a mesma inclusão que as figuras do painel já usam. A série diária fatia essa conta pelo dia. Todo dia do mês entra, com zero quando não houve movimento. A soma dos dias iguala o cartão. A variação é o inteiro de (atual − anterior) / |anterior|, omitida quando o anterior é zero.
- Financeiro reutiliza a série de gastos. O filtro de categoria restringe a série e a lista juntas. Métricas usa o mesmo cartão de gráfico só com pontos já guardados, a partir de dois. Abrir a tela não chama a Zernio.
- A biblioteca de gráficos é uma só, Recharts. Só o módulo do gráfico a importa. Visão geral, Financeiro e Métricas usam esse módulo. O módulo recebe pontos já calculados e não recalcula dinheiro.
- O chip da tabela de pedidos recentes é derivado, sem estado novo: na fila e com saldo em aberto mostra Aguardando pagamento; senão, em produção, pronto, entregue, rascunho ou confirmado.
- Atenção e o sino listam os mesmos itens: pedido na fila sem pagamento, produto com custo desatualizado, filamento com saldo negativo, insumo abaixo do mínimo e prateleira abaixo do mínimo. Filamento não tem mínimo; o saldo negativo é o aviso que o domínio já permite. Cada item abre a lista filtrada. Nada é corrigido em lote.
- A busca do topo lê produto, cliente, pedido e orçamento com a sessão do dono. Pedido e orçamento também respondem ao número, que é o id que a tabela já tem. Não há índice novo.
- Abaixo de 720 px a sidebar é gaveta, os cartões empilham e as colunas da fila rolam na horizontal.
- Leitura continua com a sessão do dono. Escrita de domínio continua nas funções. Não há chave de Zernio nem chave privilegiada no navegador.
- Onde uma tela desta spec não muda o gesto, vale o que já estava especificado para o painel operacional: página no endereço, ação destrutiva isolada e confirmada, ação frequente da linha visível.

## Testing Decisions

- Um bom teste olha o que o dono perceberia no número: qual valor, qual dia e qual variação. Não olha classe de CSS nem nome de componente.
- O único módulo testado é o que já calcula as figuras do painel. Ele ganha a série diária e a variação contra o mês anterior. Os valores esperados são literais, no mesmo estilo dos testes que já fixam vendido, recebido, a receber e gastos de um mês.
- Casos que o teste precisa travar: dia fora do mês não entra; dia sem movimento entra zerado; a soma dos dias iguala o cartão; rascunho e cancelado não entram no vendido; devolução reduz o recebido do dia; variação some quando o anterior é zero.
- O restante das telas não ganha fórmula nova. A coluna da fila, o chip e a faixa da lista apenas mostram estado e totais que a leitura já trouxe. Isso se confere no navegador, não num segundo módulo.
- O percurso no navegador atravessa todas as seções, a ficha, o drawer, a visão geral e o tema. A aparência sozinha não fecha o teste. Esse percurso não é um segundo corte automatizado.
- O módulo de domínio que já decide centavo, grama, quantidade e estado continua sendo o único lugar dessa regra. Esta spec não repete o vetor de preço.

## Out of Scope

Copiar a segunda referência como tela de Pedidos. Misturar orçamento no quadro de pedidos. Janela nova de 7, 30 ou 90 dias. Data de entrega nova. Arrastar cartão. Estado novo. Mínimo de filamento. Paleta de comando, exportação, coluna redimensionável, visão salva, rolagem infinita, seleção em massa fora do envio da fila, segundo usuário, cadastro público, nota fiscal, boleto, marketplace, resina, campanha, inbox e mensagem de aniversário. Mudar a fórmula de preço, a média do filamento, a prateleira, a fila, a entrega, o pagamento, o gasto ou a Zernio fica fora. Corrigir aviso em lote fica fora.

## Further Notes

O vocabulário está no glossário. Os ADRs de fronteira, preço, estoque, produção e Zernio continuam decidindo o comportamento. Esta spec decide a casca e manda refazer todas as telas com os mesmos componentes.

Ela contradiz `docs/design.md` onde aquele arquivo manda painel sem gráfico, fio de 1 px sem cartão e o período só em hoje, 7 dias e mês. Também substitui, na parte visual, a spec já publicada do redesenho do painel. O gesto de lista, drawer e aba daquela spec permanece, desenhado com este conjunto de componentes.

A visão geral usa o mês de calendário. A definição dos quatro números permanece a do PRD.

O corte de teste novo é um só, a série do mês no módulo das figuras do painel. Se esse corte não servir, a spec precisa ser ajustada antes dos tickets.
