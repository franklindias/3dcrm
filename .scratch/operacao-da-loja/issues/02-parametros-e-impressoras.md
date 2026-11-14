# 02: Parâmetros e impressoras

**What to build:** O dono grava o valor do kWh, a taxa de falha, a taxa de lucro, a carga tributária, o custo-hora e quantas compras entram na média do filamento. Cadastra várias impressoras, cada uma com preço de compra, vida útil em horas e potência em watts.

**Blocked by:** 01 Casca autenticada

**Status:** resolved

- [x] A carga tributária começa em zero e o X da média começa em 3
- [x] Os valores gravados continuam lá depois de recarregar
- [x] Dá para cadastrar mais de uma impressora
- [x] Vida útil zero não grava

## Comments

Entrou em `integration/operacao-da-loja` no commit `594b0bf`. A migration `20261114043721_shop_settings_and_printers` já está no projeto hospedado.
