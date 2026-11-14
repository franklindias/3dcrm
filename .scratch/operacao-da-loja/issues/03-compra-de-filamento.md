# 03: Compra de filamento

**What to build:** O dono vê o saldo em gramas de cada tipo e cor. Uma compra, com data, gramas e valor, soma esse saldo, entra na média ponderada das últimas compras e nasce como gasto. Ajuste com motivo muda os gramas e fica fora da média.

**Blocked by:** 01 Casca autenticada

**Status:** resolved

- [x] Duas compras de PLA branco, de marcas diferentes, somam no mesmo saldo
- [x] 1 kg a R$ 80 e 0,5 kg a R$ 50 dão R$ 86,67 por quilo
- [x] Com menos compras do que X, a média usa as que existem
- [x] A compra aparece em gastos pelo valor pago
- [x] Um ajuste com motivo altera os gramas e não entra na média

## Comments

Entrou em `integration/operacao-da-loja` no commit `aeac2d2`. A migration `20261114044454_compra_de_filamento.sql` já está no projeto hospedado.
