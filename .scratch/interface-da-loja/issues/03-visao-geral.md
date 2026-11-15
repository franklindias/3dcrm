# 03: Visão geral

**What to build:** O dono abre Visão geral com título, seletor de mês (padrão mês corrente em São Paulo) e Novo pedido. Quatro cartões (Vendido, Recebido, A receber, Gastos) com valor, variação e mini-linha; gráfico Visão financeira com Recharts; fila curta; pedidos recentes com chip derivado; cartão Atenção e aniversariantes dos 7 dias. Links Ver fila, Ver todos e Resolver levam às seções filtradas.

**Blocked by:** 01 Casca e componentes, 02 Série do mês

**Status:** resolved

- [x] Mês corrente e troca de mês recalculam números, linhas e gráfico
- [x] Quatro cartões e gráfico batem com a série do domínio
- [x] Fila, pedidos recentes, Atenção e aniversariantes como na spec
- [x] Chip Aguardando pagamento quando na fila e saldo em aberto