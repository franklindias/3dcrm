# 01: Casca autenticada

**What to build:** O dono entra com a única conta da loja e vê a navegação. A sessão expirada volta ao login. As seções existem, ainda vazias: Painel, Produtos, Orçamentos, Pedidos, Produção, Estoque, Clientes, Gastos, Redes e Ajustes. O painel tem sidebar, header e tema claro/escuro, como em `docs/design.md`.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Dá para entrar com a conta da loja
- [x] Sessão expirada volta ao login
- [x] A sidebar lista as seções acima e o header mostra quem entrou
- [x] Abaixo de 720 px a sidebar abre pelo header
- [x] Não há cadastro público
- [x] O header alterna tema claro e escuro, a escolha permanece neste navegador, e a primeira visita segue o sistema

## Comments

A casca entrou em `integration/operacao-da-loja` no commit `98568a9`. Cadastro público desligado no projeto hospedado. A conta do dono ficou só no `.env`.
