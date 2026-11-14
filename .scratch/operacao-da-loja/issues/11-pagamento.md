# 11: Pagamento

**What to build:** No pedido confirmado, o dono lança vários pagamentos em pix, dinheiro ou cartão. A entrada é um pagamento menor que o total. O saldo é o total depois do desconto menos a soma dos pagamentos. Uma devolução é um pagamento negativo.

**Blocked by:** 09 Pedido confirmado

**Status:** ready-for-agent

- [ ] O rascunho não recebe pagamento
- [ ] Dá para lançar mais de um pagamento, cada um com seu meio
- [ ] O saldo mostrado é o total depois do desconto menos os pagamentos
- [ ] Preço ou desconto não deixam o total menor do que já foi pago
- [ ] Um pagamento negativo reduz o recebido e aumenta o saldo
