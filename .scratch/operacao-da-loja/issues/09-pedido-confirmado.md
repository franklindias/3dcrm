# 09: Pedido confirmado

**What to build:** O dono monta um rascunho com cliente, várias linhas e um desconto, em reais ou em porcentagem. Pode cadastrar o cliente na hora. Confirmar grava a venda. No rascunho nada é pago, nada entra na fila e nada sai da prateleira. Linha ainda não comprometida pode trocar de produto, de quantidade ou sair.

**Blocked by:** 05 Produto com preço, 08 Cliente

**Status:** resolved

- [x] O rascunho não grava sem cliente
- [x] Há um desconto só, em reais ou em porcentagem, e a porcentagem incide sobre a soma das linhas já ajustadas
- [x] O desconto pode zerar o total e não pode ultrapassar a soma
- [x] A porcentagem vira centavos uma única vez
- [x] Confirmar conserva linhas, preços e desconto
- [x] No rascunho não há pagamento, fila nem baixa de prateleira
- [x] Linha ainda não enviada e não tirada da prateleira pode mudar ou ser removida
- [x] Produto com custo desatualizado pode entrar no pedido
- [x] A última venda do cliente ignora o rascunho

## Comments

Implementado no ramo `ticket/09-pedido-confirmado`. A migration `20261114060148_pedido_confirmado.sql` foi aplicada no projeto hospedado e a função `orders` foi publicada. Este ramo não foi mesclado em `integration/operacao-da-loja`.
