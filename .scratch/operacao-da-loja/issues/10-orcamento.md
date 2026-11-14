# 10: Orçamento

**What to build:** O dono envia um orçamento opcional, com um ou mais produtos, preços e um desconto. Enquanto aguarda, edita a proposta. Aceitar cria o pedido já confirmado, sem baixar a prateleira e sem entrar na fila. Recusar guarda o que foi enviado.

**Blocked by:** 09 Pedido confirmado

**Status:** resolved

- [x] Dá para vender sem orçamento
- [x] Enquanto aguarda, produtos, quantidades, preços e desconto podem mudar
- [x] Aceitar cria um pedido confirmado com esses preços e esse desconto
- [x] Esse pedido não baixa a prateleira e não entra na fila
- [x] O orçamento não reserva peça
- [x] Aceito ou recusado não volta a ser editado

## Comments

Entrou em `integration/operacao-da-loja` no commit `967669f`. A migration `20261114070042_orcamento.sql` e a função `orders` já estão no projeto hospedado.
