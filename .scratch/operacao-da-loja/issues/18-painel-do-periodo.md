# 18: Painel do período

**What to build:** O dono escolhe hoje, 7 dias ou o mês e vê vendido, recebido, a receber e gastos. No mesmo painel estão a fila, o alerta de sem pagamento, os aniversariantes dos próximos 7 dias e os mínimos de insumo e de prateleira.

**Blocked by:** 03 Compra de filamento, 04 Compra de insumo, 08 Cliente, 12 Prateleira no pedido, 17 Alerta sem pagamento

**Status:** ready-for-agent

- [ ] Vendido soma pedidos confirmados ou já andados, exceto cancelados, pela data da confirmação
- [ ] Recebido soma os pagamentos do período, inclusive os negativos
- [ ] A receber é o saldo ainda aberto
- [ ] Gastos somam compras e gastos avulsos do período
- [ ] Trocar o período troca os quatro números
- [ ] Aniversariantes são os dos próximos 7 dias
- [ ] Insumo e prateleira abaixo do mínimo aparecem
