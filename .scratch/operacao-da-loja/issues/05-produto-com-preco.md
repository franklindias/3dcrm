# 05: Produto com preço

**What to build:** O dono cadastra um produto com a composição de uma unidade: uma ou mais linhas de filamento, minutos, impressora, embalagens e manipulação. Calcular mostra a memória e grava o preço sugerido e o preço base. O preço base pode ser ajustado. Produto sob encomenda aparece num filtro próprio.

**Blocked by:** 02 Parâmetros e impressoras, 03 Compra de filamento, 04 Compra de insumo

**Status:** resolved

- [x] Produto novo copia taxa de falha, taxa de lucro e carga tributária da loja
- [x] O vetor combinado mostra o preço sugerido de R$ 29,27
- [x] A memória separa material, energia, depreciação, embalagem, manipulação, falha, lucro e tributo
- [x] Duas linhas de filamento somam no material
- [x] O preço base pode ser ajustado e o sugerido continua visível
- [x] Filamento sem compra, taxa de falha ou tributo maior ou igual a 1, ou vida útil zero, não calculam
- [x] O filtro separa o que está à venda do que é sob encomenda

## Comments

Entrou em `integration/operacao-da-loja` no commit `08d4187`. A migration `20261114052359_produto_com_preco.sql` e a função `pricing` já estão no projeto hospedado. O teste do vetor devolve 2927 centavos.
