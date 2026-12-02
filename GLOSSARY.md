# Glossário

Uma loja de impressão 3D. Os nomes abaixo são os únicos para estes conceitos. Código em inglês, interface em português, os dois apontam para a mesma linha.

## Loja

O negócio que o sistema opera. Existe uma. Há um usuário.

No código: `Shop`.

Sinônimos fora do glossário: conta, organização, workspace, tenant.

## Parâmetros da loja

Valor do kWh, taxa de falha, taxa de lucro, carga tributária, custo-hora da mão de obra, o X das últimas compras de filamento, os dias úteis, as horas úteis por dia e os dias de margem. X começa em 3. A carga tributária começa em zero. Os dias úteis começam de segunda a sexta, as horas úteis em 8 e os dias de margem em 1. Mudar kWh, taxas ou custo-hora marca produto cujo preço sugerido mudaria. O preço base já gravado permanece. Dias úteis, horas úteis e dias de margem não mudam o preço.

No código: `ShopSettings`.

## Impressora

Máquina com preço de compra, vida útil em horas e potência em watts. A calculadora usa esses três números mais os minutos do produto.

No código: `Printer`.

## Filamento

Saldo em gramas de um tipo e uma cor. PLA branco de marcas diferentes soma no mesmo saldo. Compra, consumo, perda e ajuste explicam o saldo. O saldo pode ficar negativo.

No código: `Filament`.

Sinônimos fora do glossário: bobina, rolo, spool.

## Compra de filamento

Entrada com data, gramas e valor. Soma as gramas, entra na média e gera o gasto. Ajuste e perda ficam de fora da média.

No código: `FilamentPurchase`.

## Insumo

Item contado por quantidade inteira: embalagem, saco, etiqueta. Tem custo unitário, que a última compra substitui, e um mínimo. Ajuste pede motivo.

No código: `Sku`.

## Produto

Peça do catálogo, com composição de uma unidade, preço sugerido, preço base e, se quiser, arquivos `.stl` ou `.3mf`. Pode estar à venda ou sob encomenda. Sob encomenda não tem prateleira.

No código: `Product`.

## Arquivo do produto

`.stl` ou `.3mf` de até 50 MB, opcional, um ou mais por produto. Aparece na ficha, no pedido e na fila. Trocar substitui. Pedido antigo não guarda cópia.

No código: `ProductFile`.

## Preço sugerido

Saída da fórmula em `docs/adr/0003-precificacao.md`, gravada na última vez em que o produto foi calculado.

## Preço base

Preço de venda da unidade. Nasce do preço sugerido e pode ser ajustado no produto. Não muda sozinho.

## Prateleira

Quantidade pronta para vender de um produto à venda. Sobe na reposição pronta, no ajuste e quando uma linha pronta é cancelada. Desce quando uma linha de pedido é atendida pelo estoque.

No código: `ShelfStock`.

## Reposição

Produção sem cliente e sem pedido, para aumentar a prateleira. Usa a mesma fila. Ao ficar pronta, baixa filamento e embalagem e soma a quantidade.

No código: `Replenishment`.

## Cliente

Pessoa cadastrada antes do orçamento e do pedido. Nome e telefone são obrigatórios. Aniversário, dia e mês, é opcional. A última venda é o pedido confirmado mais recente que não foi cancelado.

No código: `Customer`.

Sinônimos fora do glossário: lead, contato, deal.

## Orçamento

Registro opcional de uma proposta enviada ao cliente. Estados: aguardando, aceito, recusado. Enquanto aguarda, pode ser editado. Aceito ou recusado fica como foi enviado. Aceitar cria o pedido confirmado.

No código: `Quote`.

Sinônimos fora do glossário: cotação, estimativa, simulação.

## Pedido

Venda com cliente, uma ou mais linhas, um desconto, a data prevista de entrega e uma observação. A data é um dia, pode ficar vazia e para na entrega. A sugestão soma o que falta imprimir nos pedidos confirmados e na reposição, mais os itens deste pedido que ainda serão impressos, nas horas úteis e nos dias de margem. A observação é opcional e também para na entrega. Nasce rascunho. Qualquer status recebe pagamento. Confirmado recebe fila e prateleira. Entregue fecha preço, linhas e cancelamento; devolução continua sendo pagamento negativo.

No código: `Order`.

Sinônimos fora do glossário: OS, venda solta, deal.

## Linha

Um produto dentro do pedido, com quantidade, preço cobrado e uma observação própria. A observação da linha não substitui a do pedido. A quantidade inteira tem um estado só: aguardando, produzindo, manipulação, pronto, ou atendida pelo estoque.

No código: `OrderItem`.

## Tentativa

Registro de uma passada que falhou, guardado na própria linha. Falhar devolve a linha para aguardando. A tentativa anterior permanece.

No código: `ProductionAttempt`.

Sinônimos fora do glossário: trabalho, job, OS.

## Desconto

Um só por orçamento e um só por pedido, em reais ou em porcentagem. A porcentagem incide sobre a soma das linhas já ajustadas. O pedido herda o do orçamento.

No código: `Discount`.

## Pagamento

Valor no pedido, em pix, dinheiro ou cartão. Vários por pedido. A entrada é um pagamento menor que o total. Devolução é um pagamento negativo.

No código: `Payment`.

## Gasto

Saída de dinheiro da loja: compra de filamento, compra de insumo, aluguel, luz da loja, internet, manutenção ou marketing. A compra já nasce como gasto.

No código: `Expense`.

## Custo direto

Soma de material, energia, depreciação, embalagem e manipulação, antes da taxa de falha, do lucro e do tributo.

## Taxa de falha

Fração que você define. Entra como divisor: `1 - taxa`. Impressão que falha não altera esse número.

## Taxa de lucro

Acréscimo sobre o custo que já inclui a falha. Custo 100 e taxa 50% produzem 150, antes do tributo.

## Conta social

Conta conectada via Zernio: Instagram, TikTok, Meta Ads ou TikTok Ads. O sistema guarda o id da Zernio, não o token da rede.

No código: `SocialAccount`.

## Publicação

Post composto aqui e enviado à Zernio para Instagram, TikTok ou os dois, agora ou agendado.

No código: `SocialPost`.

## Métrica

Leitura guardada de alcance, engajamento, seguidores ou resultado de anúncio. A tela lê este registro. Quem busca a Zernio é a função de sincronização.

No código: `MetricSnapshot`.
