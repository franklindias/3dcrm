# ADR 0004 — Zernio

## Status

Aceita

## Contexto

A loja quer publicar no Instagram e no TikTok, ler métricas e acompanhar Meta Ads a partir do 3D CRM. A Zernio concentra o OAuth e a API dessas redes. O token de cada rede não pode chegar no navegador nem na Vercel.

## Decisão

Existe um profile da Zernio para a loja, criado uma vez. O id fica nos parâmetros da loja. A `ZERNIO_API_KEY` fica só nos secrets da Edge Function.

Contas:

- Instagram conectado com `loginMethod=facebook_login`, para que o mesmo consentimento sirva à publicação e aos anúncios da Meta.
- TikTok de publicação.
- Meta Ads via o fluxo de ads da Zernio, em conta `metaads`.
- TikTok Ads em conta `tiktokads`, ligada à conta de publicação quando ela existir, para Spark Ads ficarem disponíveis.

O sistema guarda o id da conta na Zernio, o tipo e o nome de exibição. Não guarda token da rede.

Publicar chama `POST /v1/posts` na função `zernio`. A mídia sobe para o bucket `social-media` do Storage, com caminho não adivinhável e leitura pública, porque a Zernio busca o arquivo pela URL sem o nosso JWT.

Métricas e resultado de anúncio entram por webhook (`analytics.synced` e o equivalente de ads) e por uma sincronização agendada. A tela de Redes lê `MetricSnapshot`. Ela não chama a Zernio.

Criar campanha fica fora desta decisão. A primeira entrega social lê gasto e resultado; não compra mídia.

## Consequências

Sem a chave e sem o profile id, a área Redes explica o que falta e não mostra número zerado como se fosse medição.

Trocar a chave da Zernio é um passo humano no painel do Supabase. A skill `wizard` cobre esse tipo de passo quando formos fazer o cutover.
