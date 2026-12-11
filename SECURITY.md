# Política de Segurança

## Versões suportadas

Como o **3D CRM** segue entrega contínua na branch principal, correções de segurança são aplicadas na versão mais recente da branch `main`.

| Branch / Versão | Suporte a correções de segurança |
| --- | --- |
| `main` (mais recente) | Sim |
| Commits anteriores | Não |

## Como reportar uma vulnerabilidade

**Por favor, não abra uma Issue pública para reportar vulnerabilidades de segurança.**

Se você encontrar uma falha de segurança (como bypass de RLS, vazamento de secrets, falha de autenticação, XSS ou exposição indevida de arquivos do Storage), reporte de forma privada usando o recurso **GitHub Security Advisories**:

- Acesse: `https://github.com/franklindias/3dcrm/security/advisories/new`

Caso o recurso não esteja disponível no momento, entre em contato diretamente com o mantenedor pelo perfil [github.com/franklindias](https://github.com/franklindias).

### O que incluir no relato

- Descrição clara da vulnerabilidade e do impacto potencial;
- Passos para reproduzir ou prova de conceito (PoC);
- Arquivos, migrations ou Edge Functions afetados;
- Sugestão de mitigação ou correção, se houver.

### Prazo de resposta

- Confirmação de recebimento: até **5 dias úteis**;
- Avaliação e plano de correção: conforme a criticidade do problema, priorizando divulgação coordenada após o patch disponível na `main`.

## Modelo de segurança do projeto

Ao contribuir ou hospedar sua própria instância, observe estas garantias arquiteturais:

- **RLS obrigatório**: toda tabela exposta via API do Supabase deve possuir políticas de Row Level Security restritas ao usuário autenticado dono dos registros ([ADR 0002](docs/adr/0002-backend-boundary.md)).
- **Segredos isolados**: chaves privilegiadas (`SUPABASE_SERVICE_ROLE_KEY`, `ZERNIO_API_KEY`, `ZERNIO_WEBHOOK_SECRET`, `ZERNIO_SYNC_SECRET`) existem exclusivamente no ambiente das Edge Functions, nunca em variáveis `VITE_*` nem no código do navegador.
- **Arquivos de produto privados**: arquivos `.stl` e `.3mf` ficam em bucket privado e são baixados somente por URLs assinadas emitidas para a sessão autenticada ([ADR 0005](docs/adr/0005-estoque-e-producao.md)).
- **Sem cadastro público**: o acesso padrão é restrito às contas criadas diretamente pelo administrador no Supabase Auth.
