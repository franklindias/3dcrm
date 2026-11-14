# 12: Prateleira no pedido

**What to build:** O dono coloca quantidade pronta de um produto à venda, com um motivo. Num pedido confirmado, atende a linha inteira por essa prateleira quando o saldo cobre a quantidade. O saldo cai na hora e a linha não vai para a fila. Produto sob encomenda não tem esse saldo.

**Blocked by:** 09 Pedido confirmado

**Status:** resolved

- [x] Um ajuste com motivo soma ou tira peças da prateleira
- [x] O rascunho não mexe nesse saldo
- [x] A linha só sai da prateleira se o saldo cobre a quantidade inteira
- [x] O saldo cai nesse momento e a linha fica atendida pelo estoque
- [x] Quando toda linha está atendida pelo estoque, o pedido fica pronto
- [x] Arquivar o produto só é possível com a prateleira em zero
- [x] Produto arquivado sai da venda nova, e o pedido antigo conserva o nome e o preço

## Comments

Entrou em `integration/operacao-da-loja` no commit `7da83f4`. A migration `20261114070939_prateleira_no_pedido.sql` e as funções `inventory` e `orders` já estão no projeto hospedado.
