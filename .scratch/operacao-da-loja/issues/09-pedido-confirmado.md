# 09: Pedido confirmado

**What to build:** O dono monta um rascunho com cliente, várias linhas e um desconto, em reais ou em porcentagem. Pode cadastrar o cliente na hora. Confirmar grava a venda. No rascunho nada é pago, nada entra na fila e nada sai da prateleira. Linha ainda não comprometida pode trocar de produto, de quantidade ou sair.

**Blocked by:** 05 Produto com preço, 08 Cliente

**Status:** ready-for-agent

- [ ] O rascunho não grava sem cliente
- [ ] Há um desconto só, em reais ou em porcentagem, e a porcentagem incide sobre a soma das linhas já ajustadas
- [ ] O desconto pode zerar o total e não pode ultrapassar a soma
- [ ] A porcentagem vira centavos uma única vez
- [ ] Confirmar conserva linhas, preços e desconto
- [ ] No rascunho não há pagamento, fila nem baixa de prateleira
- [ ] Linha ainda não enviada e não tirada da prateleira pode mudar ou ser removida
- [ ] Produto com custo desatualizado pode entrar no pedido
- [ ] A última venda do cliente ignora o rascunho
