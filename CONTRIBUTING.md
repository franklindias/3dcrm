# Contribuindo com o 3D CRM

Obrigado pelo interesse em contribuir com o **3D CRM**! Este guia ajuda você a entender o projeto, configurar o ambiente local e enviar contribuições que se encaixem bem na arquitetura e nas decisões de produto já estabelecidas.

Ao participar deste repositório, você concorda em seguir o nosso [Código de Conduta](CODE_OF_CONDUCT.md).

## Antes de começar

Este projeto mantém documentos curtos e objetivos que definem o comportamento do produto. Antes de propor ou implementar mudanças, leia os documentos ligados à área que você vai tocar:

1. [GLOSSARY.md](GLOSSARY.md) — vocabulário único do domínio (código em inglês, interface em português). Evite introduzir sinônimos fora do glossário.
2. [docs/prd.md](docs/prd.md) — escopo atual e o que está explicitamente fora de escopo sem discussão prévia.
3. [docs/design.md](docs/design.md) — casca da interface, tipografia, cores, densidade operacional e componentes.
4. [docs/adr/](docs/adr/) — decisões arquiteturais e de regra de negócio:
   - [ADR 0001 — Runtime](docs/adr/0001-runtime.md) e [ADR 0006 — Vite](docs/adr/0006-vite.md)
   - [ADR 0002 — Fronteira de backend](docs/adr/0002-backend-boundary.md)
   - [ADR 0003 — Precificação](docs/adr/0003-precificacao.md)
   - [ADR 0004 — Zernio](docs/adr/0004-zernio.md)
   - [ADR 0005 — Estoque, produção e arquivo](docs/adr/0005-estoque-e-producao.md)

> **Regra importante:** se uma proposta alterar ou contradizer um ADR (por exemplo, a fórmula de precificação, o fluxo de estoque/produção ou a arquitetura de autenticação/multi-usuário), abra primeiro uma **Issue** discutindo a mudança antes de escrever código. Mudanças estruturais devem vir acompanhadas de um novo ADR ou atualização explícita do ADR afetado.

## Formas de contribuir

- **Reportar bugs**: abra uma issue usando o template de *Relato de bug*, com passos claros para reproduzir.
- **Sugerir melhorias**: abra uma issue usando o template de *Proposta de funcionalidade* explicando o problema real na operação da loja.
- **Melhorar documentação**: correções, exemplos de self-hosting e traduções/clareza são sempre bem-vindos.
- **Corrigir bugs ou implementar issues**: procure issues abertas e comente antes de começar para evitar trabalho duplicado.

## Fluxo de desenvolvimento

1. Faça um **fork** do repositório e clone o seu fork:

```bash
git clone https://github.com/<seu-usuario>/3dcrm.git
cd 3dcrm
```

2. Siga o passo a passo de configuração local no [README.md](README.md#como-rodar-localmente).
3. Crie uma branch a partir da `main`:

```bash
git checkout -b fix/corrigir-calculo-desconto
# ou
git checkout -b feat/filtro-status-producao
```

4. Faça suas alterações mantendo o PR focado em um único objetivo.

## Regras técnicas do repositório

### Domínio, unidades e precisão
- **Dinheiro**: sempre em centavos inteiros (`bigint` no banco, `number` inteiro no código). Nunca use float para somar ou armazenar dinheiro.
- **Pesos e tempos**: gramas inteiros e minutos inteiros.
- **Taxas**: `numeric` em fração (ex.: `0.10` para 10%).
- **Fórmula de preço**: existe uma única implementação em `supabase/functions/_shared/pricing.ts`. Não duplique a fórmula no navegador ([ADR 0002](docs/adr/0002-backend-boundary.md), [ADR 0003](docs/adr/0003-precificacao.md)).

### Banco de dados, migrations e segurança
- Crie migrations sempre com a CLI: `supabase migration new <nome_descritivo>`.
- **Toda tabela exposta ao cliente deve ter Row Level Security (RLS) ativado e policies explícitas na mesma migration.**
- Nunca envie `service_role`, chaves da Zernio ou segredos para o navegador ou variáveis `VITE_*`.
- Nunca versione arquivos `.env` ou dados reais de clientes/lojas.

### Interface e acessibilidade
- Siga os tokens e a densidade operacional de [docs/design.md](docs/design.md).
- Garanta contraste adequado, foco visível, navegação por teclado e rótulos acessíveis.
- Textos da interface devem estar em português (`pt-BR`) e alinhados ao [GLOSSARY.md](GLOSSARY.md).

### Testes
- Mudanças em regras de domínio (`supabase/functions/_shared/`) devem incluir testes unitários em Deno (`*_test.ts`).
- Antes de abrir o Pull Request, valide tudo localmente:

```bash
pnpm typecheck
pnpm build
deno test supabase/functions/_shared
```

## Padrão de commits

Usamos [Conventional Commits](https://www.conventionalcommits.org/pt-br/) com mensagens diretas em português, seguindo o histórico do repositório:

```text
feat(pedidos): sugere a entrega com dias úteis, horas e margem
fix(produtos): grava o preço base ajustado
docs: adiciona guia de self-hosting
chore(ci): executa testes Deno no workflow
```

Tipos comuns: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`.

## Abrindo um Pull Request

1. Atualize sua branch com a `main` mais recente (`git rebase origin/main`).
2. Preencha o template de Pull Request explicando o **porquê** da mudança, como testar e anexando capturas de tela caso haja mudança visual.
3. Aguarde a execução do CI (verificação de tipos, build do Vite e testes Deno) e o feedback da revisão.

## Triagem de issues e PRs

Os rótulos canônicos usados na triagem estão documentados em [docs/agents/triage-labels.md](docs/agents/triage-labels.md).
