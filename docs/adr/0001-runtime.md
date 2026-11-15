# ADR 0001 — Runtime

## Status

Aceita. A escolha de Next.js foi substituída pelo [ADR 0006](0006-vite.md). O restante desta decisão continua valendo.

## Contexto

O sistema é hospedado com Supabase como banco e Edge Functions como backend. O time é uma loja só, operando em português, no Brasil.

## Decisão

- Aplicação: Vite, React 19, React Router e TypeScript, com Tailwind CSS v4. A interface roda no navegador.
- Gerenciador: pnpm. A versão exata fica travada no `package.json`.
- Dados: Supabase hospedado. Postgres, Auth, Storage e RLS.
- Backend de domínio: Supabase Edge Functions (Deno). Migrations em `supabase/migrations`. Funções em `supabase/functions`.
- Locale da interface: `pt-BR`. Fuso: `America/Sao_Paulo`. Moeda: BRL, sempre em centavos inteiros.
- Acesso: uma conta, sem cadastro público. Um segundo usuário fica para quando existir outra pessoa na loja.
- Desenvolvimento local: Supabase CLI (`supabase start`) e `pnpm dev`.

## Consequências

A fórmula de preço, a publicação e a sincronização com a Zernio não moram na interface. O navegador renderiza a tela e guarda a sessão. O detalhe dessa fronteira está no ADR 0002.
