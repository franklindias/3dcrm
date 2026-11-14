# 04: Compra de insumo

**What to build:** O dono compra embalagem ou outro insumo. A quantidade sobe, o custo unitário passa a ser o dessa compra e o gasto nasce junto. Um ajuste com motivo corrige perda ou contagem. Dá para marcar um mínimo.

**Blocked by:** 01 Casca autenticada

**Status:** resolved

- [x] A compra soma a quantidade, grava o custo unitário pago e cria o gasto
- [x] Uma compra seguinte substitui o custo unitário por o dela
- [x] O ajuste pede motivo e muda a quantidade sem criar uma compra
- [x] Insumo abaixo do mínimo fica marcado na lista

## Comments

Entrou em `integration/operacao-da-loja` no commit `052ed41`. A migration `20261114044230_compra_de_insumo.sql` já está no projeto hospedado.
