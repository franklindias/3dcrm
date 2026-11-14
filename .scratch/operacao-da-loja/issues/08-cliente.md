# 08: Cliente

**What to build:** O dono cadastra o cliente com nome e telefone, e aniversário opcional em dia e mês. Esse cadastro existe antes de um orçamento ou pedido. Arquivar tira o cliente das vendas novas e conserva o registro.

**Blocked by:** 01 Casca autenticada

**Status:** resolved

- [x] Nome e telefone são obrigatórios
- [x] Aniversário, dia e mês, é opcional
- [x] Não há como gravar uma venda só com um nome solto, sem o cadastro
- [x] Arquivar tira o cliente da escolha de uma venda nova
- [x] O registro arquivado continua podendo ser aberto

## Comments

Entrou em `integration/operacao-da-loja` no commit `0f794bb`. A migration `20261114043942_customers.sql` já está no projeto hospedado.
