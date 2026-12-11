# 3D CRM

Sistema interno de uma loja de impressão 3D. Uma loja, um time pequeno. Vocabulário em `GLOSSARY.md`.

Quando uma tarefa tocar preço, estoque, produção, gasto ou Zernio, leia o ADR da área antes de propor código. Se a saída contradizer um ADR, diga isso na resposta.

## Agent skills

### Issue tracker

Issues e PRs no GitHub (`gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Rótulos canônicos, sem renomear. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context. See `docs/agents/domain.md`.

## Product pointers

- Requisitos e fatias: `docs/prd.md`
- Runtime, pastas e skills instaladas: `docs/stack.md`
- Interface: `docs/design.md`, e a skill `frontend-design` quando a tarefa for visual
- Fórmula de preço: `docs/adr/0003-precificacao.md`
- Fronteira de dados e segredos: `docs/adr/0002-backend-boundary.md`
- Estoque, fila e arquivo: `docs/adr/0005-estoque-e-producao.md`
- Zernio: `docs/adr/0004-zernio.md`

## Precedência

1. ADRs e o PRD decidem comportamento de produto.
2. `docs/design.md` decide a casca, o tipo, a cor, a borda e o botão. `frontend-design` entra ao desenhar ou refazer uma tela, sem trocar a casca já fixada. Onde o espaçamento de página de marketing de uma skill atrapalhar um painel operacional, vale `docs/design.md`.
3. `web-design-guidelines` decide foco visível, contraste, nome acessível e teclado.
4. `vercel-react-best-practices` e `vercel-composition-patterns` decidem React.
5. `supabase` e `supabase-postgres-best-practices` decidem Postgres, RLS, Auth e Edge Functions.
6. `deploy-to-vercel` decide o deploy.
7. `tdd`, `to-tickets`, `implement` e `code-review` decidem como o trabalho é fatiado, testado e revisado.
