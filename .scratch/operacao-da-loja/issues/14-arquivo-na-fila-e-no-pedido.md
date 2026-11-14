# 14: Arquivo na fila e no pedido

**What to build:** O arquivo `.stl` ou `.3mf` do produto aparece no pedido e na linha da fila, para o dono baixar na hora de imprimir. Quem não está logado não baixa.

**Blocked by:** 07 Arquivo do produto, 09 Pedido confirmado, 13 Fila de produção

**Status:** resolved

- [x] O pedido mostra os arquivos do produto e deixa baixar
- [x] A linha na fila mostra os mesmos arquivos e deixa baixar
- [x] Produto sem arquivo não mostra um download quebrado
- [x] Sem sessão, o arquivo não baixa

## Comments

Entrou em `integration/operacao-da-loja` no commit `3fbb6ec`. O download reusa a URL assinada do bucket `product-files`. Não houve migration nova.
