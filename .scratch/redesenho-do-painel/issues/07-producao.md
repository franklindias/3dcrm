# 07: Produção

**What to build:** O dono separa a fila do cliente da produção para a prateleira. As abas são Fila e Reposição. A fila filtra por aguardando, produzindo e pronto. Começar, concluir e registrar falha abrem num drawer, com a fila ainda visível. Várias linhas seguem juntas pela seleção. A reposição abre num drawer e só oferece produto à venda. Falha continua devolvendo a linha para aguardando e baixando só o filamento. Concluir continua baixando filamento e embalagem uma vez.

**Blocked by:** 02 Lista de clientes

**Status:** ready-for-agent

- [ ] Fila e Reposição são abas da mesma página
- [ ] Dá para filtrar a fila por aguardando, produzindo e pronto
- [ ] Começar, concluir e registrar falha abrem num drawer com a fila visível
- [ ] Dá para enviar várias linhas pela seleção
- [ ] A reposição abre num drawer e não oferece produto sob encomenda nem arquivado
- [ ] Falha devolve a linha para aguardando e baixa só o filamento
