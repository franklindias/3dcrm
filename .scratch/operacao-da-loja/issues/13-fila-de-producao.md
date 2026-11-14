# 13: Fila de produção

**What to build:** O dono envia linhas de um ou de vários pedidos confirmados. Cada linha fica aguardando, depois produzindo, depois pronto. Ao produzir, indica a impressora. Ao concluir, saem os gramas de filamento e a embalagem. Ao falhar, sai só o filamento, a tentativa fica na linha e a linha volta para aguardando.

**Blocked by:** 09 Pedido confirmado

**Status:** ready-for-agent

- [ ] Confirmar o pedido não coloca a linha na fila
- [ ] Dá para enviar linhas de pedidos diferentes no mesmo gesto
- [ ] A quantidade inteira da linha tem um estado só
- [ ] A impressora fica registrada e o preço cobrado não muda
- [ ] O tempo real não é pedido
- [ ] Concluir baixa os gramas sugeridos pela composição vezes a quantidade, com ajuste possível, e baixa a embalagem
- [ ] Concluir de novo não baixa outra vez
- [ ] Falhar baixa só o filamento, guarda a tentativa e devolve a linha para aguardando
- [ ] Se os gramas não couberem no saldo, a tela avisa e a baixa acontece mesmo assim
