# 18: Painel do período

**What to build:** O dono escolhe hoje, 7 dias ou o mês e vê vendido, recebido, a receber e gastos. No mesmo painel estão a fila, o alerta de sem pagamento, os aniversariantes dos próximos 7 dias e os mínimos de insumo e de prateleira.

**Blocked by:** 03 Compra de filamento, 04 Compra de insumo, 08 Cliente, 12 Prateleira no pedido, 17 Alerta sem pagamento

**Status:** resolved

- [x] Vendido soma pedidos confirmados ou já andados, exceto cancelados, pela data da confirmação
- [x] Recebido soma os pagamentos do período, inclusive os negativos
- [x] A receber é o saldo ainda aberto
- [x] Gastos somam compras e gastos avulsos do período
- [x] Trocar o período troca os quatro números
- [x] Aniversariantes são os dos próximos 7 dias
- [x] Insumo e prateleira abaixo do mínimo aparecem

## Comments

Entrou em `integration/operacao-da-loja` no commit `69b23d6`. A migração `20261114080320_prateleira_minimo.sql` está no ramo e já estava aplicada no remoto.
