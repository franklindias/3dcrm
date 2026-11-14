# 15: Reposição

**What to build:** O dono manda produzir um produto para a prateleira, sem cliente e sem pedido. A reposição entra na mesma fila. Ao ficar pronta, saem filamento e embalagem e a quantidade sobe na prateleira. Não há alerta de pagamento.

**Blocked by:** 13 Fila de produção

**Status:** resolved

- [x] A reposição aparece na fila com os mesmos estados da linha
- [x] Não pede cliente
- [x] Não mostra alerta de sem pagamento
- [x] Pronta, baixa filamento e embalagem e soma a prateleira
- [x] Falha não soma a prateleira

## Comments

Entrou em `integration/operacao-da-loja` no commit `c433df2`. A migration `20261114072740_reposicao.sql` e a função `production` já estão no projeto hospedado.
