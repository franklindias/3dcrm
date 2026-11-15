# ADR 0002 — Fronteira entre a interface e as Edge Functions

## Status

Aceita. A leitura deixou de ser feita em Server Component; ver [ADR 0006](0006-vite.md).

## Contexto

O navegador já consegue ler e gravar no Supabase com o JWT de quem entrou. Concentrar toda escrita numa API da interface deixaria a Edge Function sem função. Concentrar toda leitura em Edge Function deixaria a tela lenta e duplicaria o que o RLS já faz.

## Decisão

Leituras passam pelo cliente Supabase com o JWT do usuário, no navegador. O RLS é a autorização.

Escritas de domínio passam por Edge Functions, chamadas com o JWT do usuário:

- `pricing` — calcula e, quando pedido, grava o preço do produto
- `orders` — confirma pedido, registra pagamento, cancela, entrega
- `production` — muda o estado da linha ou da reposição e gera o movimento de estoque
- `inventory` — compra e ajuste de filamento, insumo e prateleira
- `expenses` — gasto avulso; compra de filamento ou insumo já nasce como gasto na função `inventory`
- `zernio` — conecta conta, publica e recebe webhook

A função usa o JWT para inserir, de modo que o RLS continue valendo. A service role só entra depois de a função confirmar que o caller é dono, e só nas tabelas sociais e no webhook da Zernio.

Segredos:

- `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` na interface. A chave anon é pública por desenho.
- `ZERNIO_API_KEY` e a service role só nos secrets das Edge Functions.
- A service role não existe no navegador.

Dinheiro é `bigint` em centavos. Taxas são `numeric`. Gramas são inteiros. Hora de máquina entra em minutos inteiros.

## Consequências

A ficha do produto chama `pricing` a cada mudança relevante, com debounce, e mostra a última memória de cálculo bem-sucedida. Não há segunda implementação da fórmula no navegador. Arquivo de produto sai por URL assinada. O bucket não é público.

Um agente que precisar de um dado novo cria a policy de RLS junto com a tabela. Tabela exposta ao cliente sem policy não entra.
