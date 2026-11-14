# 13: Fila de produção

**What to build:** O dono envia linhas de um ou de vários pedidos confirmados. Cada linha fica aguardando, depois produzindo, depois pronto. Ao produzir, indica a impressora. Ao concluir, saem os gramas de filamento e a embalagem. Ao falhar, sai só o filamento, a tentativa fica na linha e a linha volta para aguardando.

**Blocked by:** 09 Pedido confirmado

**Status:** resolved

- [x] Confirmar o pedido não coloca a linha na fila
- [x] Dá para enviar linhas de pedidos diferentes no mesmo gesto
- [x] A quantidade inteira da linha tem um estado só
- [x] A impressora fica registrada e o preço cobrado não muda
- [x] O tempo real não é pedido
- [x] Concluir baixa os gramas sugeridos pela composição vezes a quantidade, com ajuste possível, e baixa a embalagem
- [x] Concluir de novo não baixa outra vez
- [x] Falhar baixa só o filamento, guarda a tentativa e devolve a linha para aguardando
- [x] Se os gramas não couberem no saldo, a tela avisa e a baixa acontece mesmo assim

## Comments

Entrou em `integration/operacao-da-loja` no commit `60794b9`. A migration `20261114070636_fila_de_producao.sql` e a função `production` já estão no projeto hospedado.
