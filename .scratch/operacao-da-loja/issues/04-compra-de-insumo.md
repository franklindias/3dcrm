# 04: Compra de insumo

**What to build:** O dono compra embalagem ou outro insumo. A quantidade sobe, o custo unitário passa a ser o dessa compra e o gasto nasce junto. Um ajuste com motivo corrige perda ou contagem. Dá para marcar um mínimo.

**Blocked by:** 01 Casca autenticada

**Status:** ready-for-agent

- [ ] A compra soma a quantidade, grava o custo unitário pago e cria o gasto
- [ ] Uma compra seguinte substitui o custo unitário por o dela
- [ ] O ajuste pede motivo e muda a quantidade sem criar uma compra
- [ ] Insumo abaixo do mínimo fica marcado na lista
