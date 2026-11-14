# 15: Reposição

**What to build:** O dono manda produzir um produto para a prateleira, sem cliente e sem pedido. A reposição entra na mesma fila. Ao ficar pronta, saem filamento e embalagem e a quantidade sobe na prateleira. Não há alerta de pagamento.

**Blocked by:** 13 Fila de produção

**Status:** ready-for-agent

- [ ] A reposição aparece na fila com os mesmos estados da linha
- [ ] Não pede cliente
- [ ] Não mostra alerta de sem pagamento
- [ ] Pronta, baixa filamento e embalagem e soma a prateleira
- [ ] Falha não soma a prateleira
