Status: ready-for-agent

# Spec: redesenho do painel

## Problem Statement

Quem abre a loja encontra um caderno: título em serifa, coluna estreita e listas sem busca, filtro, paginação ou menu de ação. O formulário curto empurra a lista para baixo. Informações diferentes de um mesmo registro ficam numa página só. O conjunto não se lê como painel de operação.

## Solution

A loja passa a ser um painel. Cada lista tem barra de trabalho, tabela e paginação. O formulário curto abre num drawer, com a lista ainda visível. O registro longo abre em página, separado por abas. Título, menu, tabela e botão usam uma só família sans. Mono fica nos números. O preço, o estoque, a fila e a Zernio continuam com as regras já aceitas.

## User Stories

1. Como dono, quero um título de página em sans, no mesmo desenho do menu e da tabela, para que a tela pareça um painel e não uma página editorial.
2. Como dono, quero dinheiro, grama e quantidade em mono com algarismos tabulares, para que os números alinhem na leitura.
3. Como dono, quero a sidebar um tom mais quieta que a área de trabalho, para que o conteúdo seja o foco.
4. Como dono, quero o item ativo da sidebar com superfície, para que eu saiba em que seção estou.
5. Como dono, quero o tema claro e o tema escuro, para que eu use o painel nos dois.
6. Como dono, quero que a primeira visita siga a preferência do sistema e que a troca fique gravada neste navegador, para que a tela não pisque e a escolha permaneça.
7. Como dono, quero a sidebar como gaveta abaixo de 720 px, aberta pelo header, para que o celular da oficina continue usável.
8. Como dono, quero o cabeçalho da página com título, uma linha de contexto, a contagem e a ação principal à direita, para que eu saiba o que a lista contém e o que fazer em seguida.
9. Como dono, quero buscar numa lista, para que eu ache um registro sem percorrer a página inteira.
10. Como dono, quero que uma busca vazia mostre a lista inteira da consulta, para que apagar o texto não esconda os registros.
11. Como dono, quero os filtros frequentes visíveis na barra, para que eu não abra um painel só para o filtro do dia.
12. Como dono, quero ver em chips quais filtros estão ativos, para que eu saiba o que a lista está mostrando.
13. Como dono, quero limpar um chip e limpar todos, para que eu volte à lista sem recomeçar a página.
14. Como dono, quero ordenar a lista pela coluna que o trabalho pede, para que o mais recente ou o menor saldo apareça primeiro.
15. Como dono, quero a página da lista no endereço, para que eu recarregue e compartilhe a mesma visão comigo mesmo.
16. Como dono, quero 20 registros por página, para que a tabela caiba na tela de trabalho.
17. Como dono, quero ler “1–20 de N” e ir à página anterior e à seguinte, para que eu saiba onde estou na lista.
18. Como dono, quero o cabeçalho da tabela fixo enquanto rolo as linhas, para que o nome da coluna não suma.
19. Como dono, quero clicar a linha e abrir o registro, para que o nome não seja o único link da tabela.
20. Como dono, quero a ação mais frequente da linha visível, para que o gesto do dia não fique escondido.
21. Como dono, quero as outras ações no menu da linha, para que a tabela não vire uma fileira de botões.
22. Como dono, quero a ação destrutiva separada no fim do menu, para que eu não a acione no lugar de uma ação comum.
23. Como dono, quero confirmar a ação destrutiva antes de ela valer, para que um clique no menu não apague o trabalho.
24. Como dono, quero o menu da linha no teclado e com nome acessível, para que eu o use sem mouse.
25. Como dono, quero um estado vazio dentro da moldura da tabela, com o próximo passo, para que a lista vazia ainda pareça lista.
26. Como dono, quero o erro da leitura na própria página, dizendo o que falhou e o que fazer, para que a tabela não finja estar vazia.
27. Como dono, quero um formulário curto num drawer à direita, para que a lista continue visível enquanto eu lanço o registro.
28. Como dono, quero fechar o drawer pela tecla Esc, pelo botão fechar e pelo clique fora, para que eu volte à lista sem salvar.
29. Como dono, quero o foco preso no drawer enquanto ele está aberto, para que eu não edite a lista por trás.
30. Como dono, quero o drawer em tela cheia abaixo de 720 px, para que o formulário caiba no celular.
31. Como dono, quero salvar no drawer e ver a lista atualizada com o aviso do que foi salvo, para que eu confira o lançamento sem mudar de seção.
32. Como dono, quero um registro longo em página própria, com abas, para que composição, preço e arquivo não disputem o mesmo bloco.
33. Como dono, quero que a aba troque o conteúdo do registro e não a seção da loja, para que eu não me perca na sidebar.
34. Como dono, quero a aba ativa no endereço, para que eu recarregue na mesma parte do registro.
35. Como dono, quero no painel quatro números do mesmo tamanho, vendido, recebido, a receber e gastos, para que o caixa do período seja uma faixa e não uma página de cartaz.
36. Como dono, quero escolher hoje, 7 dias ou o mês no cabeçalho do painel, para que a troca do período fique junto dos números.
37. Como dono, quero a fila de hoje numa tabela do painel, para que eu veja o que está em produção sem abrir a seção.
38. Como dono, quero no painel os avisos de pedido na fila sem pagamento, de insumo e prateleira abaixo do mínimo e de aniversário nos próximos 7 dias, para que o que pede ação fique separado dos números.
39. Como dono, quero buscar produto por nome, para que o catálogo grande continue operável.
40. Como dono, quero abas À venda, Sob encomenda e Arquivados na lista de produtos, para que cada tipo de peça tenha a sua lista.
41. Como dono, quero filtrar produto com custo desatualizado, para que eu ache quem precisa de recálculo.
42. Como dono, quero a marca do custo na linha do produto, para que eu veja qual custo mudou sem abrir a ficha.
43. Como dono, quero a ficha do produto em abas Composição, Preço, Arquivos e Prateleira, para que cada bloco tenha o seu lugar.
44. Como dono, quero calcular e recalcular na aba Preço, para que a memória e o preço base continuem na mesma regra de hoje.
45. Como dono, quero a prateleira só na ficha de produto à venda, para que sob encomenda continue sem saldo de prateleira.
46. Como dono, quero ajustar a prateleira e o mínimo num drawer, para que a aba Prateleira não vire um formulário longo.
47. Como dono, quero arquivar o produto no menu da ficha, para que o arquivamento não fique solto no meio da página.
48. Como dono, quero filtrar orçamento por aguardando, aceito e recusado, para que a proposta em aberto apareça primeiro.
49. Como dono, quero buscar orçamento pelo cliente, para que eu ache a proposta sem lembrar o número.
50. Como dono, quero aceitar e recusar um orçamento aguardando pelo menu da linha, para que eu não entre na ficha só para mudar a situação.
51. Como dono, quero a ficha do orçamento em abas Itens e Situação, para que o que foi proposto fique separado do desfecho.
52. Como dono, quero editar o orçamento só enquanto ele aguarda, para que aceito e recusado continuem como foram enviados.
53. Como dono, quero criar orçamento em página, para que as linhas caibam num formulário de verdade.
54. Como dono, quero filtrar pedido por rascunho, confirmado, pronto, entregue e cancelado, para que cada etapa tenha a sua lista.
55. Como dono, quero filtrar pedido pelo período da confirmação e por fila sem pagamento, para que o alerta e o caixa apontem para a mesma lista.
56. Como dono, quero buscar pedido pelo cliente, para que a venda apareça pelo nome.
57. Como dono, quero a ficha do pedido em abas Itens, Pagamento, Produção e Arquivos, para que cada tipo de informação ocupe a sua aba.
58. Como dono, quero confirmar, entregar e cancelar linha no menu do cabeçalho da ficha, para que essas ações não fiquem empilhadas no fim da página.
59. Como dono, quero lançar pagamento num drawer na aba Pagamento, para que o histórico de pagamentos continue visível.
60. Como dono, quero atender a linha pela prateleira na aba Itens, para que essa ação fique na linha e não num formulário solto.
61. Como dono, quero criar pedido em página, para que cliente, linhas e desconto caibam juntos.
62. Como dono, quero a produção em abas Fila e Reposição, para que a fila do cliente e a produção para a prateleira não se misturem.
63. Como dono, quero filtrar a fila por aguardando, produzindo e pronto, para que eu veja só o estado que vou tocar.
64. Como dono, quero começar, concluir e registrar falha num drawer, para que a fila permaneça na tela.
65. Como dono, quero enviar várias linhas juntas pela seleção, para que o envio em grupo que já existe continue na barra.
66. Como dono, quero mandar reposição pelo drawer da aba Reposição, para que eu escolha o produto à venda sem sair da fila.
67. Como dono, quero o estoque em abas Filamento e Insumo, para que os dois materiais sejam a mesma seção.
68. Como dono, quero buscar filamento por tipo e cor, para que o saldo certo apareça direto.
69. Como dono, quero lançar compra e ajuste de filamento num drawer, para que a tabela de saldos fique na página.
70. Como dono, quero buscar insumo pelo nome, para que a embalagem certa apareça direto.
71. Como dono, quero lançar compra, ajuste e mínimo de insumo num drawer, para que cada gesto tenha o seu formulário curto.
72. Como dono, quero ver na linha o insumo e a prateleira abaixo do mínimo, para que o aviso do painel tenha o mesmo sinal na lista.
73. Como dono, quero buscar cliente por nome e telefone, para que a ficha abra sem rolar a lista.
74. Como dono, quero uma aba de clientes arquivados, para que quem saiu da venda nova continue encontrável.
75. Como dono, quero filtrar aniversariantes dos próximos 7 dias, para que o aviso do painel abra a mesma lista.
76. Como dono, quero cadastrar e editar cliente num drawer, para que nome, telefone e aniversário não ocupem a página da lista.
77. Como dono, quero a ficha do cliente em abas Dados e Pedidos, para que a última venda fique com o histórico e não no meio do formulário.
78. Como dono, quero arquivar cliente no menu da ficha, para que quem tem histórico saia da venda nova sem ser apagado.
79. Como dono, quero filtrar gasto por categoria e pelo período, para que aluguel, compra e marketing não virem uma lista única sem corte.
80. Como dono, quero lançar gasto avulso num drawer, para que valor, data e categoria entrem sem empurrar a tabela.
81. Como dono, quero ver na mesma lista a compra de filamento, a compra de insumo e o gasto avulso, para que o caixa do período tenha uma origem só.
82. Como dono, quero a área Redes em abas Publicar, Contas e Métricas, para que compor, conectar e ler não ocupem a mesma coluna.
83. Como dono, quero conectar Instagram, TikTok, Meta Ads e TikTok Ads na aba Contas, para que o que falta conectar fique explícito.
84. Como dono, quero publicar ou agendar na aba Publicar, para que o composer seja a ferramenta daquela aba.
85. Como dono, quero ler métricas e publicações guardadas na aba Métricas, para que abrir Redes continue sem chamar a Zernio.
86. Como dono, quero a explicação do que falta quando não há conta, para que zero não pareça medição.
87. Como dono, quero Ajustes em abas Loja e Impressoras, para que parâmetros e máquinas não sejam um formulário contínuo.
88. Como dono, quero cadastrar impressora num drawer, para que a lista de máquinas permaneça na aba.
89. Como dono, quero entrar com a conta da loja numa tela que usa a mesma sans do painel, para que o acesso já pertença ao sistema.
90. Como dono, quero o mesmo vocabulário de botão, aviso e erro em todas as seções, para que “Salvar”, “salvo” e a frase do que fazer sejam um padrão só.

## Implementation Decisions

- A regra de produto continua a dos ADRs e do glossário. Este trabalho muda a apresentação e a navegação. Preço sugerido, preço base, média do filamento, prateleira, fila, entrega, pagamento, gasto e Zernio não ganham outra fórmula.
- O documento de interface da loja passa a descrever este painel. Onde ele ainda manda título em serifa, coluna de 720 px, grelha assimétrica e lista sem barra, vale esta spec.
- A família de interface é IBM Plex Sans. A família dos números é IBM Plex Mono. Não há serifa no painel, na entrada nem no estado vazio.
- Título de página por volta de 20 px, peso médio. Texto de tabela em 13 px. Linha da tabela perto de 40 px. Número de KPI maior que o texto, em mono, do mesmo tamanho nos quatro.
- A sidebar permanece com as seções atuais: Painel, Produtos, Orçamentos, Pedidos, Produção, Estoque, Clientes, Gastos, Redes e Ajustes. O item ativo tem superfície. Abaixo de 720 px ela continua uma gaveta.
- Claro e escuro permanecem, com a sidebar mais quieta que a área de trabalho. A classe do tema entra antes da pintura.
- A lista é um contrato só. A consulta leva busca, filtros, ordem e página. A resposta leva as linhas da página, o total e os filtros ativos. O tamanho da página é 20. Busca em branco não remove linhas. A página e a aba ficam no endereço.
- O cabeçalho da tabela permanece visível na rolagem. A linha abre o registro. O menu da linha guarda as ações secundárias, com a destrutiva isolada no fim e com confirmação. A ação frequente daquela linha fica visível.
- Drawer à direita para formulário curto: cliente, gasto avulso, impressora, compra e ajuste de filamento, compra, ajuste e mínimo de insumo, pagamento, ajuste e mínimo de prateleira, começar, concluir e falha da fila, reposição. Esc, fechar e clique fora dispensam sem salvar. Abaixo de 720 px o drawer ocupa a tela.
- Página com abas para registro longo: produto (Composição, Preço, Arquivos, Prateleira), orçamento (Itens, Situação), pedido (Itens, Pagamento, Produção, Arquivos), cliente (Dados, Pedidos). Criar produto, orçamento e pedido continua em página, porque as linhas não cabem num drawer.
- Estoque deixa de ser um menu de dois links e passa a ser uma página com abas Filamento e Insumo. Redes passa a ser Publicar, Contas e Métricas. Ajustes passa a ser Loja e Impressoras. Produção passa a ser Fila e Reposição.
- O painel mostra a faixa dos quatro números, o período no cabeçalho, a fila de hoje e os avisos. Não há gráfico.
- Aceitar e recusar orçamento aguardando pode sair do menu da linha. Confirmar, entregar e cancelar linha saem do menu do cabeçalho do pedido. O efeito de cada ação é o que a regra de domínio já define.
- Enviar várias linhas à fila continua por seleção, na barra da Fila.
- Leitura continua com a sessão do dono e as regras de acesso. Escrita de domínio continua nas funções. A lista pagina a leitura. Não há chave de Zernio nem chave privilegiada no navegador.
- Frases curtas, verbo na ação. O aviso repete o verbo no particípio. O vazio diz o próximo passo. O erro diz o que falhou e o que fazer. Sem emoji.
- Foco visível de 2 px, contraste no texto, e movimento que respeita a preferência de reduzir movimento.

## Testing Decisions

- Um bom teste olha o que o dono perceberia na lista: quais linhas aparecem, qual página, qual total e quais filtros estão ativos. Não olha nome interno de componente nem ordem de chamada.
- O único módulo novo testado é o contrato da lista. Dada a consulta, ele devolve a página de 20, o total e os filtros ativos. Os valores esperados são literais. Uma busca vazia conserva as linhas da consulta.
- O módulo de domínio que já decide centavo, grama, quantidade e estado continua sendo o único lugar dessa regra. Esta spec não cria segunda fórmula nem repete o vetor de preço.
- O teste anterior desse módulo de domínio é o modelo: primeiro o caso que falha, depois a implementação, com o resultado escrito por extenso.
- Drawer, aba e menu são o mesmo componente em todas as seções. A conferência da tela percorre o fluxo no navegador: filtrar, paginar, abrir drawer, trocar aba e acionar o menu. A aparência sozinha não fecha o teste.

## Out of Scope

Gráfico decorativo, paleta de comando, exportação, coluna redimensionável, visão salva, rolagem infinita, seleção em massa fora do envio da fila, segundo usuário, cadastro público, nota fiscal, boleto, marketplace, resina, campanha, inbox e mensagem de aniversário. Mudar a fórmula de preço, a média do filamento, a prateleira, a fila, a entrega, o pagamento, o gasto ou a Zernio fica fora.

## Further Notes

O vocabulário está no glossário. Os ADRs continuam decidindo o comportamento. Esta spec decide a casca e a navegação do painel.

O corte de teste novo é um só, o contrato da lista. Se esse corte não servir, a spec precisa ser ajustada antes dos tickets.
