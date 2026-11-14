# 11: Pagamento

**What to build:** No pedido confirmado, o dono lança vários pagamentos em pix, dinheiro ou cartão. A entrada é um pagamento menor que o total. O saldo é o total depois do desconto menos a soma dos pagamentos. Uma devolução é um pagamento negativo.

**Blocked by:** 09 Pedido confirmado

**Status:** resolved

- [x] O rascunho não recebe pagamento
- [x] Dá para lançar mais de um pagamento, cada um com seu meio
- [x] O saldo mostrado é o total depois do desconto menos os pagamentos
- [x] Preço ou desconto não deixam o total menor do que já foi pago
- [x] Um pagamento negativo reduz o recebido e aumenta o saldo

## Comments

Entrou em `integration/operacao-da-loja` no commit `a18d763`. A migration `20261114070338_pagamento.sql` e a função `orders` já estão no projeto hospedado.
