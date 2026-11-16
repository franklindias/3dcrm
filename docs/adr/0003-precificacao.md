# ADR 0003 — Precificação

## Status

Aceita em 14 de novembro de 2026. Substitui a versão que usava bobina, perda percentual e custo de estrutura.

## Contexto

O preço de uma peça cobre material, energia da impressora, depreciação, embalagem, manipulação e a parcela das impressões que falham, mais lucro e tributo. Esses números mudam. O preço base já gravado no produto permanece até um recálculo explícito.

## Decisão

A única implementação fica em `supabase/functions/_shared/pricing.ts`, executada pela função `pricing`. O teste abaixo fica vermelho antes de qualquer tela.

O produto guarda a composição de uma unidade. Pode haver várias linhas de filamento, cada uma com tipo, cor e gramas. Também guarda os minutos, as embalagens, os minutos de manipulação, a taxa de falha, a taxa de lucro e a carga tributária. Produto novo copia essas três taxas dos parâmetros da loja. A impressora não fica no produto: entra só na simulação do preço e, de novo, quando a linha vai para a impressora.

| Entrada | Onde mora |
| --- | --- |
| gramas por tipo e cor | composição do produto |
| custo por grama | média ponderada das últimas X compras daquele filamento |
| minutos | composição do produto |
| watts, preço e vida útil | impressora escolhida na simulação; a última conta guarda esses números |
| valor do kWh | parâmetros da loja |
| embalagens | quantidade × custo unitário atual do insumo |
| manipulação | minutos × custo-hora da loja |
| taxa de falha, taxa de lucro, carga tributária | composição, copiadas da loja ao criar |

```
horas        = minutos / 60
material     = Σ gramas × custo_por_grama
energia      = (watts / 1000) × horas × valor_kwh
depreciacao  = (preco_maquina / vida_util_horas) × horas
manipulacao  = (minutos_manipulacao / 60) × custo_hora
embalagem    = Σ quantidade × custo_unitario
direto       = material + energia + depreciacao + manipulacao + embalagem
com_falha    = direto / (1 - taxa_falha)
com_lucro    = com_falha × (1 + taxa_lucro)
preco        = arredonda(com_lucro / (1 - carga_tributaria))
```

O arredondamento do preço é meio para cima, uma vez, para o centavo. A memória mostra cada parcela já arredondada. O preço sugerido sai do total exato.

A conta não roda quando a vida útil é 0, a taxa de falha é ≥ 1, a carga tributária é ≥ 1, ou algum filamento da composição ainda não tem compra.

Não há perda percentual nem custo de estrutura na fórmula. Aluguel, internet e a conta de luz da loja são gastos.

A tela recalcula o preço sugerido a cada mudança da composição ou da impressora da simulação. Salvar grava o preço sugerido e preenche o preço base quando ainda não houver um. O preço base pode ser ajustado no produto. Mudança de kWh, filamento, insumo, mão de obra ou taxa de falha não altera o preço base. Se o preço sugerido de hoje for outro, o produto fica marcado e a marca diz qual custo mudou. A marca aparece na lista, na ficha e ao incluir o produto num orçamento ou pedido. A venda segue.

### Vetor de teste

Custo do filamento a 8 centavos por grama. Uma compra de 1000 g por 8000 centavos produz essa média.

- 50 g → material 400
- 120 W, 90 min, kWh a 90 centavos → energia 16,2
- máquina de 300000 centavos, vida 5000 h → depreciação 90
- 20 min de manipulação a 3000 centavos/hora → 1000
- embalagem 250
- direto 1756,2
- taxa de falha 0,10 → 1951,333…
- taxa de lucro 0,50 → 2927
- carga tributária 0
- preço sugerido **2927 centavos** (R$ 29,27)

O exemplo de máquina e energia, isolado: R$ 3.000, 5.000 h, 120 W, 90 min e kWh a R$ 0,90 dão R$ 0,90 de depreciação e R$ 0,16 de energia.

## Consequências

O preço cobrado na linha do pedido é outro campo. Pode sair do preço base. O desconto do pedido é outro campo ainda, em reais ou em porcentagem, e para na entrega.
