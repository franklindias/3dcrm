# ADR 0005 — Estoque, produção e arquivo

## Status

Aceita em 14 de novembro de 2026.

## Contexto

A loja precisa achar o arquivo para imprimir, saber quantos gramas de cada filamento existem e quantas peças prontas estão na prateleira. Controle por bobina física não entra.

## Decisão

### Filamento

O saldo é em gramas, por tipo e cor. Uma compra tem data, gramas e valor: soma as gramas, entra na média ponderada das últimas X compras e gera o gasto pelo valor pago. X mora nos parâmetros da loja e começa em 3. Com menos compras, a média usa as que existem. Ajuste e perda não entram na média.

Ao concluir ou falhar uma linha, os gramas sugeridos são os da composição vezes a quantidade. Dá para ajustá-los antes da baixa. Se o saldo não cobrir, o sistema avisa e baixa mesmo assim. O saldo pode ficar negativo até um ajuste com motivo.

### Insumo

Quantidade inteira e custo unitário. A compra soma a quantidade, grava o custo dessa compra e gera o gasto. Ajuste de quantidade pede motivo. O mínimo aparece no painel. Na baixa da produção ou da reposição, se o saldo não cobrir, o sistema avisa de forma discreta e baixa mesmo assim. O saldo pode ficar negativo até um ajuste com motivo ou nova compra.

### Prateleira

Produto à venda tem quantidade pronta. Reposição usa a mesma fila, sem cliente e sem alerta de pagamento. Ao ficar pronta, baixa filamento e embalagem e soma a quantidade. Produto sob encomenda não tem saldo.

Uma linha de pedido só sai da prateleira se o saldo cobre a quantidade inteira. O saldo cai nesse momento e a linha não vai para a fila. Orçamento não reserva. Rascunho também não. Peça feita para um cliente não entra na prateleira.

### Produção

O estado fica na linha: aguardando, produzindo, manipulação, pronto, ou atendida pelo estoque. Dá para enviar linhas de pedidos diferentes. A linha inteira tem um estado só. Confirmar o pedido não cria fila.

Ao passar para produzindo, registra-se a impressora. O preço cobrado não muda. A produção não anota o tempo real.

Concluir a impressão baixa filamento e embalagem e deixa a linha em manipulação. No fluxo, "Marcar pronto" passa a linha para pronto. Falha baixa só o filamento, guarda a tentativa na linha e devolve a linha para aguardando. Concluir ou falhar duas vezes não baixa de novo.

### Arquivo

Produto pode ter um ou mais `.stl` ou `.3mf`, até 50 MB cada. É opcional. Ficam num bucket privado do Storage. Só a sessão logada baixa, por URL assinada. Aparecem na ficha, no pedido e na fila. Trocar substitui. Pedido não congela cópia. Outro formato não entra.

### Pedido fechado

Entregue trava preço, linhas e cancelamento. Devolução de dinheiro é pagamento negativo nesse pedido. Peça que volta a ser vendida entra por ajuste na prateleira, com motivo.

## Consequências

Compra de filamento ou de insumo é um lançamento só: estoque e gasto. Aluguel, luz da loja, internet, manutenção e marketing são gastos avulsos, sem estoque.
