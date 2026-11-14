# 05: Produto com preço

**What to build:** O dono cadastra um produto com a composição de uma unidade: uma ou mais linhas de filamento, minutos, impressora, embalagens e manipulação. Calcular mostra a memória e grava o preço sugerido e o preço base. O preço base pode ser ajustado. Produto sob encomenda aparece num filtro próprio.

**Blocked by:** 02 Parâmetros e impressoras, 03 Compra de filamento, 04 Compra de insumo

**Status:** ready-for-agent

- [ ] Produto novo copia taxa de falha, taxa de lucro e carga tributária da loja
- [ ] O vetor combinado mostra o preço sugerido de R$ 29,27
- [ ] A memória separa material, energia, depreciação, embalagem, manipulação, falha, lucro e tributo
- [ ] Duas linhas de filamento somam no material
- [ ] O preço base pode ser ajustado e o sugerido continua visível
- [ ] Filamento sem compra, taxa de falha ou tributo maior ou igual a 1, ou vida útil zero, não calculam
- [ ] O filtro separa o que está à venda do que é sob encomenda
