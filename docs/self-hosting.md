# Guia de Self-Hosting e Deploy

Este guia descreve como colocar uma instância própria do **3D CRM** em produção usando **Supabase Cloud** (banco, autenticação, Storage e Edge Functions) e **Vercel** (ou qualquer serviço de hospedagem estática).

## 1. Criar e vincular o projeto no Supabase

1. Crie um projeto novo no [Supabase Dashboard](https://supabase.com/dashboard).
2. Instale a [Supabase CLI](https://supabase.com/docs/guides/cli) e autentique-se:

```bash
supabase login
```

3. Vincule o repositório local ao seu projeto remoto:

```bash
supabase link --project-ref <SEU_PROJECT_REF>
```

4. Aplique todas as migrations do banco de dados (tabelas, índices, políticas RLS e buckets do Storage):

```bash
supabase db push
```

## 2. Configurar autenticação (conta única da loja)

O 3D CRM foi desenhado para uma loja sem cadastro público aberto:

1. No Supabase Dashboard, abra **Authentication → Sign In / Providers → Email** e **desative** *Allow new users to sign up* (ou mantenha o cadastro público desligado).
2. Em **Authentication → Users**, clique em **Add user → Create new user** para criar o e-mail e a senha de acesso da loja (marque *Auto Confirm User*).
3. Em **Authentication → URL Configuration**, configure **Site URL** com a URL final do seu frontend (por exemplo, `https://crm.sualoja.com.br`).

## 3. Publicar as Edge Functions

As funções com autenticação JWT padrão:

```bash
supabase functions deploy pricing
supabase functions deploy orders
supabase functions deploy production
supabase functions deploy inventory
supabase functions deploy expenses
supabase functions deploy product-files
```

A função `zernio` recebe webhooks externos sem JWT do Supabase e valida o JWT do usuário ou a assinatura do webhook internamente (conforme `supabase/config.toml`):

```bash
supabase functions deploy zernio --no-verify-jwt
```

> As variáveis `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` são injetadas automaticamente pelo ambiente das Edge Functions do Supabase.

## 4. Configurar a integração Zernio (opcional)

A aba **Redes** é totalmente opcional. Sem configurar a Zernio, o restante do 3D CRM funciona normalmente e a tela explica o que falta configurar.

Se desejar ativar publicação e leitura de métricas:

1. Crie uma conta e gere uma chave de API na [Zernio](https://zernio.com).
2. Defina os secrets nas Edge Functions do Supabase (nunca no frontend):

```bash
supabase secrets set \
  ZERNIO_API_KEY="sua-chave-api-zernio" \
  ZERNIO_WEBHOOK_SECRET="segredo-compartilhado-do-webhook" \
  ZERNIO_SYNC_SECRET="segredo-para-sincronizacao-agendada"
```

3. No painel da Zernio, aponte o webhook para:

```text
https://<SEU_PROJECT_REF>.supabase.co/functions/v1/zernio
```

4. Consulte o [ADR 0004 — Zernio](adr/0004-zernio.md) para detalhes sobre conexão com Instagram, TikTok, Meta Ads e TikTok Ads.

## 5. Publicar o frontend

O repositório inclui `vercel.json` pronto para deploy de SPA estática com Vite.

### Na Vercel

1. Importe o repositório (ou o seu fork) na Vercel.
2. Configure o framework como **Vite** (build: `pnpm build`, saída: `dist`).
3. Adicione as duas variáveis de ambiente:
   - `VITE_SUPABASE_URL`: `https://<SEU_PROJECT_REF>.supabase.co`
   - `VITE_SUPABASE_ANON_KEY`: chave `anon` / `publishable` do projeto Supabase.
4. Faça o deploy.

### Em outro host estático (Cloudflare Pages, Netlify, Nginx, etc.)

1. Defina `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no momento do build.
2. Execute `pnpm install --frozen-lockfile && pnpm build`.
3. Publique a pasta `dist/` com fallback de todas as rotas desconhecidas para `/index.html`.

## 6. Primeiros passos após o login

1. Entre com a conta criada no passo 2.
2. Acesse **Ajustes** para configurar tarifa de kWh, taxas padrão (falha, lucro, tributos), custo-hora, dias/horas úteis e cadastrar suas impressoras.
3. Cadastre suas primeiras compras em **Estoque** (filamentos e insumos) para habilitar o cálculo automático de custo por grama e embalagem nos produtos.

## Checklist de segurança para produção

- [ ] Cadastro público (`Allow new users to sign up`) desativado no Supabase Auth.
- [ ] Nenhuma chave `service_role`, `ZERNIO_API_KEY` ou senha de banco colocada em variáveis `VITE_*`.
- [ ] Migrations aplicadas integralmente (`supabase db push`) para garantir RLS ativo em todas as tabelas.
- [ ] Backup automático do banco conferido no Supabase Dashboard.
