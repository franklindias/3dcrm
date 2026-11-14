# 16: Entrega, cancelamento e devolução

**What to build:** O dono marca o pedido entregue. Isso não mexe no estoque e fecha preço, linhas e cancelamento. Antes disso, cancelar devolve à prateleira o que tinha saído dela e o que já estava pronto para o cliente. Filamento já baixado e pagamento já lançado permanecem. Depois da entrega, o dinheiro volta como pagamento negativo e a peça que volta a ser vendida entra por ajuste na prateleira.

**Blocked by:** 11 Pagamento, 12 Prateleira no pedido, 13 Fila de produção

**Status:** ready-for-agent

- [ ] Entregue não altera prateleira, filamento nem insumo
- [ ] Depois de entregue, preço, linhas e cancelamento não mudam
- [ ] Cancelar uma linha atendida pelo estoque devolve a quantidade
- [ ] Cancelar uma linha pronta para o cliente manda a quantidade para a prateleira
- [ ] Filamento já consumido ou perdido no cancelamento continua baixado
- [ ] Pagamento já lançado continua no pedido
- [ ] Depois da entrega, um pagamento negativo e um ajuste com motivo registram a devolução da peça
