# PRD — 3D CRM

Sistema interno de uma loja de impressão 3D: cadastrar a peça e o preço, orçar, vender, produzir, controlar gramas e prateleira, lançar gastos e, numa leva seguinte, publicar e medir Instagram, TikTok e anúncios.

Data: 14 de novembro de 2026. Status: especificações implementadas (mantido como contrato de produto vivo).

Os nomes estão em [GLOSSARY.md](../GLOSSARY.md). A fórmula está no [ADR 0003](adr/0003-precificacao.md). Estoque, fila e arquivo estão no [ADR 0005](adr/0005-estoque-e-producao.md).

## Premissas

- Uma loja e um usuário. Um segundo papel espera uma segunda pessoa.
- Interface em português, valores em reais, fuso de São Paulo.
- O fatiador fica fora. A composição guarda gramas e minutos.
- Carga tributária começa em zero.
- Issues e propostas de evolução ficam nas GitHub Issues deste repositório.
- Criar anúncio, nota fiscal, marketplace, portal do cliente e envio de mensagem ficam para depois das fatias abaixo.

## Um dia na loja

Você abre o painel e vê o que entrou, o que falta receber, a fila e quem faz aniversário. O cliente pede um suporte de câmera. Se a peça já está no catálogo, o orçamento sai do preço base. Se for a primeira vez, ela vira produto, com composição, preço e o `.3mf`. O cliente responde, o orçamento vira pedido e o pix entra em qualquer status. Você envia a linha para produção, baixa o arquivo e imprime. Ao concluir a impressão, saem os gramas de PLA branco e a embalagem, e o pedido vai para manipulação. No fluxo, cada cartão avança para a etapa seguinte: imprimir, manipulação, pronto e entrega. Se já havia peça na prateleira, a linha é atendida pelo estoque e não entra na fila.

## O que existe

- Parâmetros da loja: kWh, taxa de falha, taxa de lucro, carga tributária, custo-hora, X das compras, dias úteis, horas úteis por dia e dias de margem.
- Impressora: preço, vida útil em horas, watts. Várias.
- Filamento: saldo em gramas por tipo e cor.
- Insumo: quantidade, custo unitário, mínimo.
- Produto: composição, preço sugerido, preço base, arquivos, prateleira se estiver à venda.
- Cliente: nome, telefone, aniversário opcional.
- Orçamento e pedido, com um desconto em reais ou porcentagem.
- Pagamentos e gastos.
- Conta social, publicação e métrica, a partir da fatia 9.

## Produto

A composição é de uma unidade e pode ter várias linhas de filamento. Calcular preenche o preço sugerido e o preço base. O preço base pode ser arredondado no produto. Ele não muda sozinho. Se um custo mudar e o sugerido de hoje for outro, o produto fica marcado, com o nome do custo. Dá para vender assim mesmo.

Arquivo `.stl` ou `.3mf` é opcional, um ou mais, até 50 MB cada. Aparece na ficha, no pedido e na fila. Só a sessão logada baixa. Trocar substitui. Outro formato não entra.

O catálogo tem filtro para sob encomenda. Arquivar exige prateleira em zero. Apagar só é possível sem pedido, orçamento ou reposição, e com a prateleira em zero; com histórico, arquive. Orçamento e pedido antigos conservam nome, composição e preços.

## Cliente

Orçamento e pedido, inclusive rascunho, exigem cliente já cadastrado. Dá para cadastrar na hora, e o pedido só grava depois disso. A ficha mostra a última venda: o pedido confirmado mais recente que não foi cancelado, pela data da confirmação. O painel lista aniversariantes dos próximos 7 dias. A mensagem sai por fora. Cliente com histórico se arquiva.

## Orçamento

Opcional. Enquanto aguarda, dá para mudar produtos, quantidades, preços e desconto. Aceito ou recusado fica como foi enviado. Aceitar cria o pedido já confirmado, sem baixar prateleira e sem entrar na fila. Não reserva peça.

## Pedido

Rascunho guarda cliente, linhas, desconto e a data prevista. A data sugerida soma o que ainda falta imprimir na loja e os itens deste pedido que ainda serão impressos. Entram pedidos confirmados com linha não impressa e reposição que ainda está na fila. Manipulação, pronto, prateleira e cancelado ficam de fora. O pedido em edição entra uma vez, pelos itens da tela. Esse tempo vira dias úteis pelas horas de cada dia útil, e os dias de margem entram depois. A impressão começa hoje, se hoje for dia útil, ou no próximo dia útil. Dá para trocar a data. Pagamento, fila e prateleira só existem depois de confirmar.

No confirmado, linha que ainda não foi enviada e não saiu da prateleira pode trocar de produto, de quantidade ou ser removida. Depois disso, produto e quantidade travam. Preço da linha e desconto seguem editáveis até a entrega, sem deixar o total abaixo do que já foi pago.

Há um desconto só, em reais ou em porcentagem. A porcentagem incide sobre a soma das linhas já ajustadas e vira centavos uma vez. Pode zerar o total e não pode ultrapassá-lo. O pedido herda o desconto do orçamento.

O pedido tem uma observação opcional, e cada linha tem a sua. As duas seguem editáveis até a entrega, mesmo quando produto e quantidade já travaram. Passam de 1000 caracteres e não gravam.

A linha sai da prateleira só se o saldo cobre a quantidade inteira. O saldo cai na hora e a linha fica atendida pelo estoque.

O pedido fica pronto quando toda linha está pronta ou atendida pelo estoque. Entregue é uma ação sua, não mexe no estoque e fecha o pedido: sem mudar preço, sem cancelar.

Cancelar antes disso devolve à prateleira o que tinha saído dela e o que já estava pronto para o cliente. Filamento já consumido ou perdido permanece. Pagamento permanece. Devolução é pagamento negativo.

Depois de entregue, dinheiro que volta é pagamento negativo nesse pedido. Peça que volta a ser vendida entra por ajuste na prateleira.

### Pagamento

Pix, dinheiro ou cartão. Vários por pedido. A entrada é um pagamento menor. Saldo = total depois do desconto − soma dos pagamentos, com a devolução já negativa.

Enviar para produção sem nenhum pagamento deixa alerta no pedido, na fila e no painel. O alerta segue até a entrega. O primeiro pagamento tira o alerta. Saldo restante continua visível, sem esse alerta.

## Produção

Você escolhe linhas de um ou de vários pedidos e envia. Cada linha fica aguardando, produzindo, em manipulação e pronto. A quantidade inteira tem um estado só. Ao produzir, você indica a impressora. Concluir a impressão baixa o material e manda para manipulação; no fluxo, marcar pronto fecha essa etapa. O preço não muda. O tempo real não é anotado.

Pronto baixa filamento e embalagem. Falha pede os gramas, já sugeridos pela composição vezes a quantidade, baixa só o filamento, guarda a tentativa na linha e devolve a linha para aguardando. A baixa acontece uma vez.

Reposição é a mesma fila, sem cliente e sem alerta de pagamento. Pronta, baixa filamento e embalagem e soma a prateleira.

## Estoque e gastos

Compra de filamento soma gramas, entra na média das últimas X e gera o gasto. Sem compra, o material não calcula. Saldo insuficiente avisa e baixa mesmo assim. Ajuste pede motivo.

Compra de insumo soma quantidade, grava o custo unitário e gera o gasto. Ajuste pede motivo.

Aluguel, luz da loja, internet, manutenção e marketing são gastos avulsos: valor, data e categoria.

## Painel

Período: 1, 3 ou 6 meses corridos, terminando no mês escolhido. O de 1 mês mostra um ponto por dia. Os de 3 e 6 meses somam um ponto por semana, de segunda a domingo. A variação compara com o período anterior do mesmo tamanho e continua no cartão. No mês de hoje, os dois lados param no mesmo dia: dia 10 compara do dia 1 ao dia 10 do período anterior. Sem movimento nesse período anterior, o cartão mostra um traço. Um mês já encerrado compara o mês inteiro. O gráfico do mês corrente termina hoje; os dias seguintes não entram. Vendido é a soma dos pedidos confirmados ou já andados, exceto cancelados, pela data da confirmação. Recebido inclui devolução. A receber é o saldo aberto. Gastos é a soma dos gastos. Lucro bruto é vendido menos o custo de produzir as peças vendidas (material, energia, depreciação, embalagem, manipulação e falha da memória do produto). A margem média é esse lucro sobre o vendido.

Também aparecem a fila, o alerta de sem pagamento, o custo desatualizado, os aniversariantes e os mínimos de insumo e de prateleira.

## Fatias

Cada fatia atravessa tela, função e tabela.

### 1. Casca

Login de um usuário, sidebar e header, página vazia por seção.

Aceite: sessão expirada volta ao login. A casca segue [docs/design.md](design.md) no desktop e abaixo de 720 px.

### 2. Parâmetros e impressoras

kWh, taxas, custo-hora, X, e impressora com nome, preço, vida útil e watts.

Aceite: vida útil zero não grava. Sem nome não grava.

### 3. Produto e calculadora

Composição, memória, preço sugerido, preço base e arquivo.

Aceite: o vetor do ADR 0003 devolve 2927 centavos num teste Deno, antes da tela. A tela mostra R$ 29,27. Taxa de falha 1 não calcula. Arquivo que não é `.stl` nem `.3mf`, ou passa de 50 MB, não entra.

### 4. Filamento, insumo e compra

Saldos, média, ajuste e o gasto que nasce com a compra.

Aceite: 1 kg a R$ 80 e 0,5 kg a R$ 50 dão R$ 86,67 por quilo. A compra aparece em gastos. Ajuste não entra na média.

### 5. Clientes

Cadastro, última venda e aniversariantes.

Aceite: pedido sem cliente não grava. Rascunho não conta como última venda.

### 6. Orçamento e pedido

Linhas, desconto, confirmação, pagamento e prateleira quando houver saldo.

Aceite: qualquer status recebe pagamento, inclusive rascunho, pronto e entregue. Rascunho não baixa prateleira. Desconto acima da soma não grava. Aceitar orçamento cria pedido confirmado sem entrar na fila.

### 7. Produção

Fila com linhas de vários pedidos, impressora, baixa de filamento e embalagem, falha, reposição e mínimo da prateleira.

Aceite: concluir duas vezes não baixa duas vezes. Falha devolve a linha para aguardando e não baixa embalagem. Reposição pronta soma a prateleira. Pedido em produção sem pagamento mostra o alerta.

### 8. Painel

Os quatro números do período e os avisos da fatia 7.

Aceite: os números batem com pedidos, pagamentos e gastos do período.

### 9. Publicar

Conectar Instagram, TikTok, Meta Ads e TikTok Ads pela Zernio. Composer com texto, mídia e publicar agora ou agendar. A mídia vai para o bucket do [ADR 0004](adr/0004-zernio.md).

Aceite: a chave da Zernio não aparece em variável `NEXT_PUBLIC_` nem em resposta ao navegador. Publicar nas duas redes cria uma publicação.

### 10. Métricas

Guardar métrica de post, seguidores e resultado de anúncio. A tela lê o que está salvo.

Aceite: abrir Redes não chama a Zernio. Sem conta, a tela não mostra zero no lugar de "ainda sem medição". Criar campanha não faz parte desta fatia.

## Redes

A Zernio é a única integração com Instagram, TikTok e anúncios.

- Conectar devolve uma `authUrl`.
- Publicar usa `POST /v1/posts`.
- Métricas vêm de `GET /v1/analytics` e `GET /v1/analytics/dashboard`, puxados pela função.
- Seguidores vêm de `GET /v1/accounts/follower-stats`.
- Anúncios em leitura usam a Ads API para gasto e resultado de `metaads` e `tiktokads`.

Instagram entra pelo login do Facebook, para o mesmo consentimento servir à publicação e ao anúncio.

## Fora destas fatias

Nota fiscal, boleto, Mercado Livre, leitura de G-code, resina, várias lojas, várias moedas, portal do cliente, criação de campanha, inbox e envio de mensagem. Quando uma delas entrar, vira ADR próprio.

## Riscos

- A fórmula implementada duas vezes diverge no centavo. O ADR 0002 fecha isso: uma implementação, a tela só exibe.
- Aluguel lançado em gasto e também dentro da peça contaria duas vezes. A fórmula não tem custo de estrutura.
- Chave da Zernio ou arquivo de produto aberto na URL pública. Arquivo de produto sai por URL assinada. A chave fica no ADR 0004.
- Métrica consultada ao vivo estoura o limite da Zernio. A fatia 10 lê cópia local.
- Anúncio criado por engano gasta dinheiro da loja. A criação não está especificada.

## Fatiamento de novas entregas

Novas evoluções fora das fatias entregues devem ser discutidas em GitHub Issues (e virar ADR quando alterarem regra de produto ou arquitetura).
