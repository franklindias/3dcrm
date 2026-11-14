# 17: Alerta sem pagamento

**What to build:** Enviar um pedido para produção sem nenhum pagamento deixa um alerta no pedido, na fila e no painel. O primeiro pagamento tira o alerta. O saldo que ainda falta continua visível, sem esse mesmo alerta.

**Blocked by:** 11 Pagamento, 13 Fila de produção

**Status:** resolved

- [x] Pedido na fila sem pagamento mostra o alerta nos três lugares
- [x] O alerta permanece enquanto não houver pagamento
- [x] Uma entrada, ou o pagamento total, tira o alerta
- [x] Com saldo em aberto depois de um pagamento, o valor restante aparece e o alerta de sem pagamento não

## Comments

Entrou em `integration/operacao-da-loja` no commit `cf60530`. A frase é "Esse pedido está na fila sem pagamento." Não houve migration nova.
