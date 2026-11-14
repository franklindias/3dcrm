# 12: Prateleira no pedido

**What to build:** O dono coloca quantidade pronta de um produto à venda, com um motivo. Num pedido confirmado, atende a linha inteira por essa prateleira quando o saldo cobre a quantidade. O saldo cai na hora e a linha não vai para a fila. Produto sob encomenda não tem esse saldo.

**Blocked by:** 09 Pedido confirmado

**Status:** ready-for-agent

- [ ] Um ajuste com motivo soma ou tira peças da prateleira
- [ ] O rascunho não mexe nesse saldo
- [ ] A linha só sai da prateleira se o saldo cobre a quantidade inteira
- [ ] O saldo cai nesse momento e a linha fica atendida pelo estoque
- [ ] Quando toda linha está atendida pelo estoque, o pedido fica pronto
- [ ] Arquivar o produto só é possível com a prateleira em zero
- [ ] Produto arquivado sai da venda nova, e o pedido antigo conserva o nome e o preço
