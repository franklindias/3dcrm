# 07: Arquivo do produto

**What to build:** O dono anexa um ou mais arquivos `.stl` ou `.3mf` ao produto, até 50 MB cada, e baixa o arquivo na ficha enquanto está logado. Trocar um arquivo substitui o anterior.

**Blocked by:** 05 Produto com preço

**Status:** resolved

- [x] Dá para anexar mais de um arquivo `.stl` ou `.3mf`
- [x] Outro formato não entra
- [x] Arquivo acima de 50 MB não entra
- [x] Quem está logado baixa o arquivo na ficha
- [x] Sem sessão, o arquivo não baixa
- [x] Trocar um arquivo substitui o que estava

## Comments

Entrou em `integration/operacao-da-loja` no commit `2972cfb`. A migration `20261114060311_arquivo_do_produto.sql` já está no projeto hospedado. O bucket `product-files` fica privado.
