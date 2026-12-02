# Interface

A casca é um painel de operação: sidebar, header e uma área de trabalho. Tipo, cor, borda e botão estão neste arquivo: IBM Plex Sans e IBM Plex Mono, sem serifa.

Ao construir ou alterar UI, siga este arquivo. `frontend-design` entra ao desenhar ou refazer uma tela, sem trocar a casca já fixada.

## Caráter

Painel de operação. Fundo osso, título em IBM Plex Sans, números em IBM Plex Mono com algarismos tabulares, uma linha de 1 px separando as coisas. O painel inicial é o único lugar com grelha assimétrica. O resto são listas e formulários.

## Tokens

Herdados da skill, sem segunda paleta:

| Papel | Valor |
| --- | --- |
| Canvas | `#F7F6F3` |
| Superfície | `#FFFFFF` |
| Tinta | `#111111` |
| Texto secundário | `#787774` |
| Fio | `#EAEAEA` |
| Botão primário | fundo `#111111`, texto `#FFFFFF`, raio 6 px |
| Falha | fundo `#FDEBEC`, texto `#9F2F2D` |
| Em curso | fundo `#E1F3FE`, texto `#1F6C9F` |
| Concluído | fundo `#EDF3EC`, texto `#346538` |
| Atenção | fundo `#FBF3DB`, texto `#956400` |

## Tema

Dois temas, os mesmos papéis. A referência de painel é o app da Linear depois do refresh de 2025: a sidebar fica um tom mais escura que a área de trabalho, o header é baixo e previsível, e o cinza é quente em vez de azulado. A outra referência é o painel da Vercel: fio de 1 px, sem cartão flutuando. O índigo da Linear fica de fora. O tipo é IBM Plex Sans, não Geist. O botão continua tinta sobre superfície.

A primeira visita segue `prefers-color-scheme`. O header alterna claro e escuro e grava a escolha neste navegador. A classe entra no `html` antes da pintura, para a tela não piscar.

| Papel | Claro | Escuro |
| --- | --- | --- |
| Canvas (sidebar) | `#F7F6F3` | `#141311` |
| Superfície (header e conteúdo) | `#FFFFFF` | `#1C1B19` |
| Tinta | `#111111` | `#F4F2EE` |
| Texto secundário | `#787774` | `#A39E96` |
| Fio | `#EAEAEA` | `#2E2B28` |
| Botão primário | fundo tinta, texto superfície | fundo tinta, texto canvas |
| Foco | contorno de 2 px na tinta, offset 2 px | o mesmo |

Os pastéis de estado continuam claros nos dois temas, com o texto escuro da tabela de cima, para o contraste valer em cima do chip.

Tipo, via `next/font`. Sem serifa no painel.

- Título de página: IBM Plex Sans, cerca de 20 px, peso médio
- Menu, tabelas e botões: IBM Plex Sans
- Dinheiro, gramas e quantidades: IBM Plex Mono com `tabular-nums`
- Não há serifa no painel, na entrada nem no estado vazio

Ícones: Phosphor, peso bold, um único tamanho (20 px na sidebar, 16 px em botão). Sem Lucide, Feather ou Heroicons.

## Casca

```
+------------------+--------------------------------------+
| 3D CRM           |  Pedidos                      conta  |
|                  |--------------------------------------|
| Painel           |                                      |
| Fluxo            |   título da página                   |
| Produtos         |   conteúdo                           |
| Orçamentos       |                                      |
| Pedidos          |                                      |
| Produção         |                                      |
| Estoque          |                                      |
| Clientes         |                                      |
| Gastos           |                                      |
| Redes            |                                      |
| Ajustes          |                                      |
+------------------+--------------------------------------+
```

- Sidebar de 232 px, canvas, um tom mais quieta que a superfície da área de trabalho, fio à direita. Item ativo: a mesma superfície da área de trabalho, raio 6 px, sem pílula. A superfície marca a seção.
- Header de 52 px, superfície, fio embaixo. À esquerda o nome da página em IBM Plex Sans. À direita, o controle de tema e o nome de quem entrou. O controle usa Phosphor bold e o nome acessível "Usar tema escuro" ou "Usar tema claro".
- O título da página fica no conteúdo, em IBM Plex Sans, cerca de 20 px e peso médio. O header não repete esse título em outra família.
- Padding do conteúdo: 32 px no desktop, 16 px abaixo de 720 px.
- Abaixo de 720 px a sidebar sai da tela e abre pelo header. O chão de fábrica usa o celular.
- A tela de entrar usa a mesma IBM Plex Sans e o mesmo título de página. Não há serifa.

A sidebar inteira fica visível para o único usuário.

## Páginas

**Painel.** Uma grelha assimétrica, cartões com `1px solid #EAEAEA`, raio 8 px, padding 24 px. Os números grandes são vendido, recebido, a receber, gastos e lucro bruto do período. No lucro bruto, a margem média fica em texto secundário sob o valor. Abaixo, a fila de hoje, aniversariantes e os mínimos de insumo e de prateleira. Sem gráfico decorativo. O período troca esses números: 1, 3 ou 6 meses, terminando no mês escolhido.

**Listas** (produtos, pedidos, orçamentos, produção, estoque, clientes, gastos). Toda lista segue o mesmo contrato. A consulta leva busca, filtros, ordem e página. A resposta leva as linhas da página, o total e os filtros ativos. O tamanho da página é 20 (`LIST_PAGE_SIZE` em `lib/list.ts`). Busca em branco não remove linhas. A página, a aba e os filtros ficam no endereço.

A faixa de cima, nesta ordem:

1. Título e ação principal (`PageHeader`). A ação frequente abre drawer ou página. Segmentos de situação (abas da lista) ficam no cabeçalho.
2. Filtros logo abaixo do cabeçalho: busca por texto e, quando a seção tiver, um recorte extra (período, aniversário, custo). Enviar a busca volta para a página 1 e conserva a situação. Cada filtro ativo vira um chip removível, com "Limpar todos".
3. Faixa de resumo, se a lista tiver total em dinheiro ou quantidade.
4. Tabela de largura cheia, fio entre as linhas, sem cartão por linha. Cabeçalho em texto secundário, 13 px, linha perto de 40 px. Cabeçalho de coluna ordenável troca crescente e decrescente no endereço. Dinheiro alinhado à direita em mono. A linha abre o registro.
5. Paginação (`ListPagination`): intervalo "início–fim de total" em mono e os links Anterior e Seguinte. A página fora do total volta para a última página válida.

Enquanto a lista carrega, o título, os filtros e a ação principal ficam no lugar. O skeleton (classe `.skeleton`) cobre o resumo e as linhas, que são o que muda com a consulta. O texto "Carregando…" fica só para leitor de tela. Sem stagger, sem sombra. `prefers-reduced-motion: reduce` deixa o skeleton parado.

Uma lista nova usa `listPage` e `ListPagination`. O skeleton fica no resumo e nas linhas. Não inventa outra barra, outro tamanho de página nem outro texto de "carregando" no lugar da tabela.

**Fluxo.** Quadro do orçamento até a entrega. Cada cartão é um orçamento em aberto ou um pedido. Seis colunas, nesta ordem: orçamento, aguardando impressão, imprimindo, manipulação, pronto, entregue. A rolagem é de cada coluna; o quadro rola na horizontal quando as seis não cabem. O cartão abre o orçamento ou o pedido. No título vai o nome do cliente (com reticências se for longo); abaixo, a data prevista de entrega. Atrasado é entrega anterior a hoje. Em risco é entrega hoje ou amanhã — a marcação de cor só vale enquanto não entregou. Ao lado do valor: pago, parcial ou não pago. Cada cartão, fora Entregue, tem o botão da etapa seguinte: Aceitar, Imprimir, Para manipulação, Marcar pronto ou Marcar entrega.

**Produção.** Duas abas no cabeçalho: Fila e Reposição. A fila é um quadro de três colunas (para imprimir, produzindo, pronto). O que ainda não está numa máquina fica num cartão por pedido, com as peças em linhas alinhadas, do mais atrasado para o que tem prazo folgado. O que está na máquina é um cartão só. O tempo mostrado é a estimativa do produto vezes a quantidade. Atrasado é entrega anterior a hoje. Em risco é entrega hoje ou amanhã. A seleção termina numa impressora. A reposição da prateleira fica na outra aba.

**Produto.** Formulário numa coluna de no máximo 720 px. A memória de cálculo fica ao lado no desktop e abaixo no celular, em superfície branca com fio. O preço sugerido é dinheiro, em IBM Plex Mono com algarismos tabulares. Os arquivos ficam nessa mesma ficha.

**Redes.** Composer numa coluna; métricas no mesmo vocabulário do painel. Conta desconectada mostra o que falta conectar, com um botão "Conectar Instagram" (ou TikTok, Meta Ads, TikTok Ads).

## Movimento

A entrada de uma rota pode fades os blocos principais uma vez, 200 ms, só opacidade. Sem stagger em linha de tabela, sem blob no fundo, sem sombra de card. Botão primário vai a `#333333` no hover e `scale(0.98)` no active. `prefers-reduced-motion: reduce` deixa tudo parado.

Foco visível: contorno de 2 px em `#111111` com offset de 2 px. Contraste de texto segue a `web-design-guidelines` mesmo quando um pastel da skill ficar curto; nesse caso escureça o texto do pastel, não o fundo.

## Escrita da interface

Frases curtas, verbo na ação: "Salvar produto", "Confirmar pedido", "Conectar Instagram". O toast repete o verbo no particípio: "Produto salvo", "Pedido confirmado".

Estado vazio diz o próximo passo: "Nenhum PLA branco ainda. Lance a primeira compra para calcular."

Erro diz o que falhou e o que fazer: "A Zernio recusou a publicação. Confira se o Instagram está conectado."

Sem emoji. Sem nome genérico de pessoa ou empresa nos exemplos de código. Use peças e materiais de impressão 3D: "Suporte de câmera, PLA branco, 42 g".
