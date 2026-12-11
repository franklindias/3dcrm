## Resumo

<!-- Descreva o que este PR faz e qual problema resolve. -->

Closes #

## Tipo de mudança

- [ ] Correção de bug (`fix`)
- [ ] Nova funcionalidade (`feat`)
- [ ] Refatoração (`refactor`)
- [ ] Documentação (`docs`)
- [ ] Infraestrutura / CI (`chore`)

## Alinhamento de produto e arquitetura

- [ ] Segue o vocabulário de `GLOSSARY.md` (código em inglês, UI em `pt-BR`).
- [ ] Respeita os ADRs em `docs/adr/` (ou documenta explicitamente a mudança/novo ADR).
- [ ] Não duplica a fórmula de precificação no frontend (ADR 0002 / ADR 0003).
- [ ] Se adiciona/altera tabelas no banco, inclui migration com RLS e policies explícitas.
- [ ] Nenhum segredo (`service_role`, chaves Zernio, `.env`) foi exposto no frontend ou no commit.

## Como testar

<!-- Liste os passos e comandos executados para validar a mudança. -->

- [ ] `pnpm typecheck`
- [ ] `pnpm build`
- [ ] `deno test supabase/functions/_shared`

## Capturas de tela (quando houver mudança visual)

<!-- Anexe prints (claro/escuro ou mobile, se aplicável). -->
