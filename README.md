# 3D CRM

[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue.svg)](LICENSE)
[![CI](https://github.com/franklindias/3dcrm/actions/workflows/ci.yml/badge.svg)](https://github.com/franklindias/3dcrm/actions/workflows/ci.yml)
[![PRs bem-vindos](https://img.shields.io/badge/PRs-bem--vindos-brightgreen.svg)](CONTRIBUTING.md)

Sistema open source de gestão interna para lojas de impressão 3D. Reúne em um só lugar a calculadora de precificação, catálogo de peças com arquivos `.stl`/`.3mf`, orçamentos, pedidos, fila de produção, controle de filamento e prateleira, gastos, painel financeiro e publicação em redes sociais.

> O projeto foi desenhado para a operação real de uma loja brasileira de impressão 3D: interface em `pt-BR`, valores em centavos de Real (`BRL`) e fuso `America/Sao_Paulo`.

## Funcionalidades

- **Painel**: visão de 1, 3 ou 6 meses com vendido, recebido, a receber, gastos, lucro bruto, margem média, comparativo com o período anterior, fila ativa, alertas de atenção e aniversariantes dos próximos 7 dias.
- **Calculadora e Produtos**: composição de peça com múltiplos filamentos, tempo de impressão, manipulação, embalagem, depreciação e energia da impressora, taxa de falha, margem de lucro e carga tributária ([ADR 0003](docs/adr/0003-precificacao.md)). Armazena arquivos `.stl` e `.3mf` (até 50 MB) com download autenticado por URL assinada e sinaliza automaticamente quando algum custo muda.
- **Orçamentos e Pedidos**: criação de propostas com desconto em reais ou porcentagem, conversão em pedido confirmado, sugestão automática de data de entrega considerando a fila aberta e os dias/horas úteis da loja, observações por pedido e por linha, múltiplos pagamentos (Pix, dinheiro, cartão) e devoluções.
- **Produção e Fluxo**: fila unificada para linhas de pedidos e ordens de reposição de prateleira, registro da impressora usada, avanço pelas etapas (`aguardando` → `produzindo` → `manipulação` → `pronto` → `entregue`), baixa automática de filamento/embalagem e registro de falhas de impressão.
- **Estoque**: saldo de filamento em gramas por tipo e cor com custo médio ponderado das últimas `X` compras, controle de insumos com alerta de mínimo e controle de prateleira pronta para venda ([ADR 0005](docs/adr/0005-estoque-e-producao.md)).
- **Clientes**: cadastro com telefone, aniversário opcional, histórico e data da última venda.
- **Gastos**: compras de filamento e insumo geram gasto automaticamente; despesas avulsas (aluguel, luz, internet, manutenção, marketing) ficam consolidadas no mesmo fluxo.
- **Redes (opcional)**: integração via [Zernio](docs/adr/0004-zernio.md) para conectar Instagram, TikTok, Meta Ads e TikTok Ads, agendar publicações e consultar métricas sincronizadas sem expor chaves no navegador.
- **Ajustes**: parâmetros da loja (tarifa de kWh, taxas padrão, custo-hora, janela de compras do filamento, dias/horas úteis e margem de prazo) e cadastro de impressoras.

## Arquitetura e Stack

```text
Navegador
  └─ Vite + React 19 + React Router + Tailwind CSS v4
        ├─ Leituras no Postgres com o JWT do usuário (autorização via RLS)
        └─ Escritas de domínio via Supabase Edge Functions (Deno)
              ├─ pricing, orders, production, inventory, expenses, product-files
              └─ zernio ── HTTPS ──► Zernio ──► Instagram, TikTok, Meta Ads
```

| Camada | Tecnologia |
| --- | --- |
| Frontend | Vite 8, React 19, React Router 8, TypeScript, Tailwind CSS v4, Recharts, Phosphor Icons |
| Banco, Auth e Storage | Supabase (PostgreSQL 17, Row Level Security, Auth, Storage) |
| Backend de domínio | Supabase Edge Functions (Deno + Zod) |
| Testes de domínio | `deno test` (`supabase/functions/_shared/*_test.ts`) |
| Deploy sugerido | Build estático na Vercel (ou qualquer host SPA) + Supabase Cloud |

Detalhes arquiteturais estão em [docs/stack.md](docs/stack.md) e nos registros de decisão em [docs/adr/](docs/adr/).

## Como rodar localmente

### Pré-requisitos

- [Node.js](https://nodejs.org/) 20+
- [pnpm](https://pnpm.io/) 10 (`corepack enable`)
- [Supabase CLI](https://supabase.com/docs/guides/cli) + Docker (para rodar Postgres, Auth, Storage e Edge Functions localmente)
- [Deno](https://deno.com/) 2+ (opcional para desenvolvimento da UI, necessário para rodar os testes das Edge Functions)

### 1. Clonar e instalar dependências

```bash
git clone https://github.com/franklindias/3dcrm.git
cd 3dcrm
pnpm install
```

### 2. Subir o Supabase local e aplicar as migrations

```bash
supabase start
```

O comando sobe o banco, aplica todas as migrations em `supabase/migrations/` (incluindo políticas RLS e buckets do Storage) e imprime no terminal `API URL` e `anon key` (ou `publishable key`).

### 3. Criar a conta inicial da loja

Por desenho, o cadastro público é desativado (`enable_signup = false` em `supabase/config.toml`). Para entrar no sistema local:

1. Abra o Supabase Studio local em `http://127.0.0.1:54323`.
2. Acesse **Authentication → Users → Add user → Create new user**.
3. Crie um usuário com e-mail e senha (marque *Auto Confirm User*).

### 4. Configurar variáveis de ambiente

Copie o arquivo de exemplo e preencha com os valores exibidos pelo `supabase start`:

```bash
cp .env.example .env
```

```env
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=<sua-anon-key-local>
```

### 5. Iniciar as Edge Functions e o frontend

Em um terminal, sirva as Edge Functions:

```bash
supabase functions serve --no-verify-jwt
```

> Em produção, apenas a função `zernio` roda sem verificação automática de JWT no gateway (ela valida JWT nas ações autenticadas e assinatura nos webhooks), conforme configurado em `supabase/config.toml`.

Em outro terminal, inicie a interface:

```bash
pnpm dev
```

Acesse `http://localhost:3000` (ou `http://127.0.0.1:3000`) e faça login com o usuário criado no passo 3.

## Testes e validação

```bash
# Verificação de tipos TypeScript
pnpm typecheck

# Build de produção do frontend
pnpm build

# Testes de domínio e fórmula de precificação (Deno)
deno test supabase/functions/_shared
```

## Hospedagem própria (Self-hosting)

Veja o guia completo em [docs/self-hosting.md](docs/self-hosting.md) para subir sua própria instância em produção com Supabase Cloud, Edge Functions, Zernio (opcional) e Vercel.

## Documentação

| Documento | Conteúdo |
| --- | --- |
| [docs/prd.md](docs/prd.md) | Requisitos, regras de negócio e escopo do produto |
| [GLOSSARY.md](GLOSSARY.md) | Vocabulário canônico de domínio (código em inglês, UI em pt-BR) |
| [docs/stack.md](docs/stack.md) | Stack, estrutura de pastas e limites arquiteturais |
| [docs/design.md](docs/design.md) | Diretrizes de interface, tokens visuais e componentes |
| [docs/adr/](docs/adr/) | Decisões de arquitetura (runtime, fronteira de backend, precificação, Zernio, estoque/produção, Vite) |
| [docs/self-hosting.md](docs/self-hosting.md) | Guia de deploy e configuração em produção |

## Como contribuir

Contribuições de terceiros são muito bem-vindas! Antes de abrir uma Issue ou Pull Request, leia:

- [CONTRIBUTING.md](CONTRIBUTING.md) — fluxo de contribuição, padrões de código, commits, RLS e revisão.
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — código de conduta da comunidade.
- [SECURITY.md](SECURITY.md) — como reportar vulnerabilidades de segurança de forma responsável.

## Licença e atribuições

O código do **3D CRM** é distribuído sob a licença [MIT](LICENSE).

O diretório `.agents/skills/` inclui skills auxiliares de terceiros mantidas para apoio ao desenvolvimento com agentes (como `mattpocock/skills`, `supabase/agent-skills`, `vercel-labs/agent-skills` e `anthropics/skills`), cada uma sujeita à licença de seu respectivo repositório de origem (veja [docs/stack.md](docs/stack.md)).
