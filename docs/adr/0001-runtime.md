# ADR 0001 — Runtime

## Status

Aceita

## Contexto

O sistema será hospedado na Vercel, com Supabase como banco e Edge Functions como backend. O time é uma loja só, operando em português, no Brasil.

## Decisão

- Aplicação: Next.js com App Router, React 19, TypeScript, Tailwind CSS v4, na Vercel.
- Gerenciador: pnpm. A versão exata fica travada no `package.json` no dia em que a aplicação for criada.
- Dados: Supabase hospedado. Postgres, Auth, Storage e RLS.
- Backend de domínio: Supabase Edge Functions (Deno). Migrations em `supabase/migrations`. Funções em `supabase/functions`.
- Locale da interface: `pt-BR`. Fuso: `America/Sao_Paulo`. Moeda: BRL, sempre em centavos inteiros.
- Acesso: uma conta, sem cadastro público. Um segundo usuário fica para quando existir outra pessoa na loja.
- Desenvolvimento local: Supabase CLI (`supabase start`) e `pnpm dev`.

## Consequências

A fórmula de preço, a publicação e a sincronização com a Zernio não moram em Route Handlers da Vercel. A Vercel renderiza a interface e a sessão. O detalhe dessa fronteira está no ADR 0002.
