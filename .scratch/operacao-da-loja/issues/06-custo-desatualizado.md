# 06: Custo desatualizado

**What to build:** Quando o kWh, a máquina, o filamento, o insumo, a mão de obra ou a taxa de falha mudam e o preço sugerido de hoje seria outro, o produto fica marcado com o nome do custo que mudou. O preço base permanece. A marca não impede usar o produto.

**Blocked by:** 05 Produto com preço

**Status:** resolved

- [x] A marca aparece na lista, na ficha e ao escolher o produto
- [x] A marca diz qual custo mudou
- [x] O preço base gravado não muda sozinho
- [x] Dá para recalcular quando o dono pedir, e a marca sai se o sugerido voltar a bater
- [x] O produto marcado continua podendo ser escolhido

## Comments

Entrou em `integration/operacao-da-loja` no commit `460e3fc`. A migration `20261114055740_custo_desatualizado.sql` e a função `pricing` já estão no projeto hospedado.
