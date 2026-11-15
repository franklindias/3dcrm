# 02: Série do mês

**What to build:** O módulo de domínio que já calcula vendido, recebido, a receber e gastos ganha a série diária do mês de calendário (São Paulo), a variação contra o mês anterior e os testes literais da spec: dia fora do mês não entra; dia sem movimento entra zerado; soma dos dias iguala o cartão; rascunho e cancelado fora do vendido; devolução reduz recebido do dia; variação omitida quando o anterior é zero.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Série diária cobre todos os dias do mês escolhido
- [x] Soma dos dias iguala os quatro totais do mês
- [x] Variação percentual inteira omitida quando o mês anterior é zero
- [x] Testes Deno cobrem os casos da spec