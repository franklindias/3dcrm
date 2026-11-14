# 16: Entrega, cancelamento e devolução

**What to build:** O dono marca o pedido entregue. Isso não mexe no estoque e fecha preço, linhas e cancelamento. Antes disso, cancelar devolve à prateleira o que tinha saído dela e o que já estava pronto para o cliente. Filamento já baixado e pagamento já lançado permanecem. Depois da entrega, o dinheiro volta como pagamento negativo e a peça que volta a ser vendida entra por ajuste na prateleira.

**Blocked by:** 11 Pagamento, 12 Prateleira no pedido, 13 Fila de produção

**Status:** resolved

- [x] Entregue não altera prateleira, filamento nem insumo
- [x] Depois de entregue, preço, linhas e cancelamento não mudam
- [x] Cancelar uma linha atendida pelo estoque devolve a quantidade
- [x] Cancelar uma linha pronta para o cliente manda a quantidade para a prateleira
- [x] Filamento já consumido ou perdido no cancelamento continua baixado
- [x] Pagamento já lançado continua no pedido
- [x] Depois da entrega, um pagamento negativo e um ajuste com motivo registram a devolução da peça

## Comments

Entrou em `integration/operacao-da-loja` no commit `3c2e00d`. A migração `20261114075150_entrega_cancelamento.sql` foi aplicada e a função `orders` foi publicada.
