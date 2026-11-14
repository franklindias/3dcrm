# 3D CRM

Sistema interno de uma loja de impressão 3D. Serve para cotar uma peça, vender, produzir, baixar estoque, lançar gastos e publicar nas redes a partir de um só lugar.

Ainda não há aplicação. Este repositório guarda o contrato do produto e as skills que os agentes devem seguir ao construir.

## Leia nesta ordem

1. [docs/prd.md](docs/prd.md) — o que o sistema faz, para quem, e em que ordem se constrói.
2. [GLOSSARY.md](GLOSSARY.md) — os nomes certos. Código, issues e interface usam estes termos.
3. [docs/stack.md](docs/stack.md) — onde cada parte roda.
4. [docs/design.md](docs/design.md) — a casca do produto (sidebar, header, painel).
5. [docs/adr/](docs/adr/) — decisões que um agente não reabre em silêncio.

## Como o trabalho entra

Issues e specs ficam em `.scratch/`. O fluxo dos agentes está em [AGENTS.md](AGENTS.md).

Para fatiar o PRD em tickets, peça `/to-tickets` apontando para `docs/prd.md`. Para construir um ticket, peça `/implement`.
