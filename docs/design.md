# Interface

A casca é um painel de operação: sidebar, header e uma área de trabalho. A lei visual é a skill `minimalist-ui` (cor, borda, botão, ícone). O tipo do painel, da entrada e do estado vazio está neste arquivo: IBM Plex Sans e IBM Plex Mono, sem serifa. Este arquivo fixa o que a skill, escrita para página editorial, não decide sozinha.

Ao construir ou alterar UI, carregue `minimalist-ui` e siga este arquivo quando os dois divergirem em tipo, densidade, movimento ou layout de aplicação.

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

Tipo, via `next/font`. A skill pede serifa no título e Geist na interface; neste painel isso não vale.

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
| Produtos         |   título da página                   |
| Orçamentos       |   conteúdo                           |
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

**Painel.** Uma grelha assimétrica, cartões com `1px solid #EAEAEA`, raio 8 px, padding 24 px. Os números grandes são vendido, recebido, a receber e gastos do período. Abaixo, a fila de hoje, aniversariantes e os mínimos de insumo e de prateleira. Sem gráfico decorativo. Um período (hoje, 7 dias, mês) troca os quatro números.

**Listas** (produtos, pedidos, clientes, filamentos, gastos). Tabela de largura cheia, fio entre as linhas, sem cartão por linha. Cabeçalho em texto secundário. Dinheiro alinhado à direita em mono.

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
