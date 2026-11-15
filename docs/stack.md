# Stack

Decisão de runtime: [ADR 0001](adr/0001-runtime.md). A interface em Vite: [ADR 0006](adr/0006-vite.md). Fronteira de backend: [ADR 0002](adr/0002-backend-boundary.md).

## O que roda onde

```
navegador
  └─ Vite (React Router)
        ├─ lê Postgres com o JWT do usuário (RLS)
        └─ chama Edge Function com o mesmo JWT
              ├─ pricing, orders, production, inventory, expenses
              └─ zernio ── HTTPS ──► Zernio ──► Instagram, TikTok, Meta Ads
```

| Peça | Escolha |
| --- | --- |
| UI | Vite, React 19, React Router, TypeScript |
| Estilo | Tailwind CSS v4, tokens em `docs/design.md` |
| Hospedagem da UI | build estático; a Vercel serve o `dist` se for o destino |
| Banco, auth, arquivos | Supabase |
| Backend | Supabase Edge Functions |
| Validação na borda da função | Zod |
| Teste da fórmula e das transições | Deno test, red-green-refactor via `/tdd` |
| Idioma e moeda | pt-BR, centavos de real |

## Pastas, quando a aplicação existir

```
app/                         rotas e telas
supabase/migrations/         schema e RLS
supabase/functions/_shared/  pricing.ts e clientes internos
supabase/functions/pricing/
supabase/functions/orders/
supabase/functions/production/
supabase/functions/inventory/
supabase/functions/expenses/
supabase/functions/zernio/
```

Ainda não criar essas pastas até o ticket da fatia correspondente.

## Skills instaladas

Ficam em `.agents/skills/`, no escopo do projeto, para o Cursor. Atualizar com `npx skills update`.

| Skill | Para quê | Origem |
| --- | --- | --- |
| conjunto do Matt Pocock (`grill-with-docs`, `to-spec`, `to-tickets`, `implement`, `tdd`, `code-review`, `triage`, e as demais copiadas) | fatiar, implementar, revisar | [mattpocock/skills](https://skills.sh/mattpocock/skills) |
| `supabase` | Auth, RLS, Edge Functions, Storage, CLI | [supabase/agent-skills](https://skills.sh/supabase/agent-skills) |
| `supabase-postgres-best-practices` | schema, índice, policy | o mesmo repositório |
| `vercel-react-best-practices` | React | [vercel-labs/agent-skills](https://skills.sh/vercel-labs/agent-skills) |
| `vercel-composition-patterns` | API de componente | o mesmo |
| `web-design-guidelines` | acesso por teclado, contraste, nomes | o mesmo |
| `deploy-to-vercel` | deploy | o mesmo |
| `frontend-design` | direção visual de tela nova | [anthropics/skills](https://skills.sh/anthropics/skills/frontend-design) |

`design-taste-frontend` é de site institucional, com fotografia e shader, e não foi instalada.

Uma skill em progresso no repositório do Matt Pocock, `software-factory`, foi ignorada pelo instalador por erro de YAML. O fluxo que vamos usar não depende dela.

Skills de propósito estreito que vieram no conjunto do Matt Pocock (`migrate-to-shoehorn`, `git-guardrails-claude-code`, `teach`, `scaffold-exercises`) permanecem instaladas e só entram se a tarefa for a delas.

## O que não entra na primeira aplicação

Route Handler como backend de domínio, Prisma, service role no navegador, biblioteca de gráficos, kit de dashboard pronto, segunda implementação da fórmula no navegador.
