Status: resolved

# Spec: operação da loja

## Problem Statement

Quem abre a loja calcula preço de cabeça, perde o arquivo da peça, não sabe quantos gramas restam de cada filamento e não enxerga junto o que entrou, o que está na fila e o que falta receber.

## Solution

Um sistema para uma loja e um usuário. O produto guarda composição, preço e arquivo. O orçamento, quando existe, vira pedido. O pedido cobra, entra na fila ou sai da prateleira, e baixa gramas e embalagem quando a peça fica pronta. O painel mostra o período. Numa leva seguinte, publicar e ler redes passa só pela Zernio.

## User Stories

1. Como dono, quero entrar com uma conta, para que ninguém de fora use a loja.
2. Como dono, quero voltar ao login quando a sessão expirar, para que a loja não fique aberta.
3. Como dono, quero um painel com sidebar e header, para que eu ache produto, orçamento, pedido, produção, estoque, cliente, gasto e redes.
4. Como dono, quero guardar o valor do kWh, para que a energia da peça use a tarifa da conta de luz.
5. Como dono, quero guardar taxa de falha, taxa de lucro, carga tributária e custo-hora, para que produto novo já nasça com elas.
6. Como dono, quero a carga tributária começando em zero, para que eu preencha quando souber a carga.
7. Como dono, quero definir quantas compras entram na média do filamento, começando em 3, para que uma compra atípica saia da conta com o tempo.
8. Como dono, quero cadastrar várias impressoras com preço, vida útil em horas e watts, para que cada peça use a máquina certa.
9. Como dono, quero que vida útil zero não grave, para que a depreciação não divida por zero.
10. Como dono, quero criar um produto com uma ou mais linhas de filamento, minutos, impressora, embalagens e manipulação, para que o preço saia da composição de uma unidade.
11. Como dono, quero que o produto novo copie as taxas da loja, para que eu não redigite falha, lucro e tributo.
12. Como dono, quero calcular e ver a memória com material, energia, depreciação, embalagem, manipulação, falha, lucro e tributo, para que eu entenda o preço sugerido.
13. Como dono, quero o preço base preenchido pelo sugerido e ajustável no produto, para que eu arredonde sem perder a conta.
14. Como dono, quero que mudança de kWh, máquina, filamento, insumo, mão de obra ou taxa de falha não altere o preço base, para que um preço já combinado permaneça.
15. Como dono, quero uma marca dizendo qual custo mudou, na lista, na ficha e ao incluir o produto, para que eu recalcule quando fizer sentido.
16. Como dono, quero vender um produto marcado, para que a marca não trave o balcão.
17. Como dono, quero que filamento sem compra, taxa de falha maior ou igual a 1, tributo maior ou igual a 1 ou vida útil zero impeça o cálculo, para que o preço não saia de uma conta inválida.
18. Como dono, quero anexar um ou mais `.stl` ou `.3mf` de até 50 MB, para que eu baixe o arquivo na hora de imprimir.
19. Como dono, quero que outro formato ou arquivo maior não entre, para que o cadastro só tenha o que a impressora abre.
20. Como dono, quero baixar o arquivo na ficha, no pedido e na fila, para que eu não procure em outra pasta.
21. Como dono, quero que só a sessão logada baixe, para que o arquivo não fique público.
22. Como dono, quero que trocar o arquivo substitua o anterior, para que a ficha mostre o desenho atual.
23. Como dono, quero marcar produto sob encomenda e filtrar o catálogo, para que peça única não pareça prateleira.
24. Como dono, quero arquivar produto só com a prateleira em zero, para que peça à venda não suma com saldo.
25. Como dono, quero que produto arquivado saia da venda nova e o histórico conserve nome, composição e preços, para que pedido antigo continue legível.
26. Como dono, quero ver o saldo em gramas de cada tipo e cor, para que PLA branco de marcas diferentes seja um saldo só.
27. Como dono, quero lançar compra com data, gramas e valor, para que o saldo suba, a média ponderada das últimas compras se atualize e o gasto nasça junto.
28. Como dono, quero que, com menos de X compras, a média use as que existem, para que a primeira compra já calcule.
29. Como dono, quero que ajuste e perda fiquem fora da média, para que uma contagem não mude o custo.
30. Como dono, quero um aviso quando a baixa passar do saldo, e a baixa mesmo assim, para que a fila não pare e o negativo espere um ajuste com motivo.
31. Como dono, quero comprar insumo e ver quantidade, custo daquela compra e o gasto, para que embalagem tenha saldo e custo.
32. Como dono, quero ajustar insumo com motivo, para que perda ou contagem fique registrada.
33. Como dono, quero ver insumo e prateleira abaixo do mínimo no painel, para que eu reponha antes de faltar.
34. Como dono, quero cadastrar cliente com nome e telefone e aniversário opcional, para que todo orçamento e pedido apontem para uma pessoa.
35. Como dono, quero cadastrar o cliente na hora e só então gravar o pedido, para que não exista pedido sem cliente.
36. Como dono, quero ver a última venda como o pedido confirmado mais recente que não foi cancelado, para que rascunho não pareça venda.
37. Como dono, quero aniversariantes dos próximos 7 dias no painel, para que eu mande a mensagem por fora.
38. Como dono, quero que o sistema não envie essa mensagem, para que o contato continue no meu telefone.
39. Como dono, quero arquivar cliente com orçamento ou pedido, para que o histórico fique e ele saia das vendas novas.
40. Como dono, quero um orçamento opcional, com vários produtos, para que eu saiba o que foi enviado e ainda aguarda resposta.
41. Como dono, quero editar produtos, quantidades, preços e desconto enquanto o orçamento aguarda, para que a proposta acompanhe a conversa.
42. Como dono, quero que orçamento aceito ou recusado fique como foi enviado, para que o registro não mude depois da resposta.
43. Como dono, quero que aceitar crie o pedido já confirmado, sem baixar prateleira e sem entrar na fila, para que eu decida o cumprimento depois.
44. Como dono, quero que orçamento não reserve peça, para que a prateleira só caia no pedido confirmado.
45. Como dono, quero um rascunho com cliente, linhas e desconto, sem pagamento, fila ou prateleira, para que eu monte a venda antes de confirmar.
46. Como dono, quero confirmar o pedido, para que pagamento, fila e prateleira passem a valer.
47. Como dono, quero alterar ou remover linha que ainda não foi enviada nem saiu da prateleira, para que eu corrija o pedido confirmado enquanto nada foi consumido.
48. Como dono, quero travar produto e quantidade depois da fila ou da prateleira, para que a peça em curso não troque no meio.
49. Como dono, quero ajustar o preço da linha e o desconto até a entrega, para que o valor final acompanhe o combinado.
50. Como dono, quero um desconto só, em reais ou em porcentagem, herdado do orçamento, para que eu não empilhe dois descontos.
51. Como dono, quero a porcentagem sobre a soma das linhas já ajustadas, arredondada uma vez, para que o total feche em centavos.
52. Como dono, quero impedir desconto maior que a soma e total menor que o já pago, para que o pedido não fique negativo nem deva ao cliente sem uma devolução explícita.
53. Como dono, quero atender a linha pela prateleira só quando o saldo cobre a quantidade inteira, para que a peça saia na hora e não entre na fila.
54. Como dono, quero o pedido pronto quando toda linha está pronta ou atendida pelo estoque, para que eu saiba que pode ser entregue.
55. Como dono, quero marcar entregue na mão, sem mexer no estoque, para que a entrega feche preço, linhas e cancelamento.
56. Como dono, quero cancelar antes da entrega e devolver à prateleira o que saiu dela ou já estava pronto para o cliente, para que a peça física não suma.
57. Como dono, quero que filamento já consumido ou perdido permaneça baixado no cancelamento, para que a perda não volte ao saldo.
58. Como dono, quero que pagamento já lançado permaneça, e a devolução seja um pagamento negativo, para que o caixa explique o dinheiro.
59. Como dono, quero, depois de entregue, lançar pagamento negativo e, se a peça voltar a ser vendida, um ajuste na prateleira, para que o pedido fechado não seja reaberto.
60. Como dono, quero vários pagamentos em pix, dinheiro ou cartão, para que a entrada seja só um pagamento menor.
61. Como dono, quero ver o saldo como total depois do desconto menos os pagamentos, para que eu saiba o que falta receber.
62. Como dono, quero um alerta no pedido, na fila e no painel quando a produção segue sem nenhum pagamento, para que eu não esqueça de cobrar.
63. Como dono, quero que o primeiro pagamento tire esse alerta e o saldo restante continue visível, para que entrada e saldo não pareçam a mesma coisa.
64. Como dono, quero enviar linhas de pedidos diferentes para a fila, para que cada linha fique aguardando, produzindo e pronto.
65. Como dono, quero um estado só para a quantidade inteira da linha, para que três peças iguais não virem três cartões.
66. Como dono, quero indicar a impressora ao produzir, sem mudar o preço cobrado e sem anotar o tempo real, para que a máquina fique registrada e o preço permaneça o da linha.
67. Como dono, quero, ao concluir, baixar os gramas sugeridos pela composição vezes a quantidade, podendo ajustá-los, e também a embalagem, para que o estoque acompanhe a peça pronta.
68. Como dono, quero que uma segunda conclusão não baixe de novo, para que um duplo clique não consuma duas vezes.
69. Como dono, quero, ao falhar, baixar só o filamento, guardar a tentativa na linha e devolver a linha para aguardando, para que eu imprima de novo sem perder o histórico.
70. Como dono, quero produzir para a prateleira na mesma fila, sem cliente e sem alerta de pagamento, para que, ao ficar pronto, saiam filamento e embalagem e entre a quantidade.
71. Como dono, quero lançar aluguel, luz da loja, internet, manutenção e marketing com valor, data e categoria, para que gasto da loja não entre na peça.
72. Como dono, quero no painel, por hoje, 7 dias ou mês, vendido pela data da confirmação sem os cancelados, recebido com devolução, a receber e gastos, para que o período feche com os lançamentos.
73. Como dono, quero conectar Instagram, TikTok, Meta Ads e TikTok Ads pela Zernio, para que não haja conexão direta com as redes.
74. Como dono, quero escrever uma vez e publicar agora ou agendar no Instagram e no TikTok, para que a publicação saia dos dois lugares.
75. Como dono, quero ler métricas, seguidores, gasto e resultado de anúncio do que já foi guardado, para que abrir a tela não chame a Zernio.
76. Como dono, quero uma tela que diga o que falta conectar, para que zero não pareça medição.
77. Como dono, quero que a chave da Zernio não apareça no navegador, para que o segredo fique só na função.

## Implementation Decisions

- Um módulo de domínio é a única fronteira testável. Ele calcula preço, confirma e entrega pedido, registra pagamento, envia e conclui linha, falha, compra e ajusta estoque, e devolve centavos, gramas e estados. A interface e as Edge Functions chamam esse módulo. Não há segunda fórmula no cliente.
- Dinheiro é centavo inteiro. Taxa é fração. Grama é inteira. Minuto da composição é inteiro. O preço sugerido arredonda uma vez, meio para cima. A memória mostra parcelas arredondadas. O sugerido sai do total exato.
- A energia usa watts da impressora, minutos do produto e o kWh da loja. A depreciação usa preço e vida útil da impressora e os mesmos minutos. Aluguel, internet e conta de luz não entram na peça.
- O custo por grama é a média das últimas X compras, pesada pelas gramas. Compra gera saldo e gasto no mesmo ato. Insumo faz o mesmo com quantidade e custo unitário.
- O estado da produção mora na linha, não numa ordem de serviço. Reposição é linha sem pedido. Tentativa só existe como histórico de falha na própria linha.
- Arquivo de produto fica em armazenamento privado e sai por endereço temporário da sessão. Mídia de rede segue a regra já aceita para a Zernio buscar o arquivo.
- Leitura passa pelo banco com a sessão do usuário e regras de acesso. Escrita de domínio passa pelas funções. A chave da Zernio e a chave privilegiada do banco não entram na aplicação web.
- Há um usuário. Não há cadastro público.

## Testing Decisions

- Um bom teste olha o que o dono perceberia: centavos, gramas, quantidades, estados e alertas. Não olha tabela, nome de função interna nem ordem de chamada.
- O módulo de domínio é o único módulo testado nesta spec. Não há teste anterior no repositório.
- O primeiro teste é o vetor do ADR 0003: preço sugerido de 2927 centavos. Em seguida, média de R$ 86,67 por quilo, saldo negativo, baixa única, falha que devolve a linha, rascunho que não mexe no estoque, entrega que fecha o preço e desconto que não passa da soma.
- A tela não faz parte deste corte. Ela mostra o que o módulo já devolveu.

## Out of Scope

Nota fiscal, boleto, marketplace, leitura de G-code, resina, segunda loja, segunda moeda, portal do cliente, segundo usuário, criação de campanha, inbox e envio de mensagem de aniversário. Bobina física, ordem de serviço e custo de estrutura não fazem parte do modelo.

## Further Notes

O vocabulário está no glossário. As fatias de construção estão no PRD. Esta spec cobre o comportamento. Os tickets é que quebram as fatias.

O corte de teste é um só, o módulo de domínio. Se esse corte não servir, a spec precisa ser ajustada antes dos tickets.

## Comments

Implementada em `integration/operacao-da-loja`. A ponta com a revisão é `e4e18c4`. A sincronização agendada da Zernio recusa a chamada enquanto faltarem `ZERNIO_SYNC_SECRET` na função e `project_url` e `zernio_sync_secret` no Vault.
