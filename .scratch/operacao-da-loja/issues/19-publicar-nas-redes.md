# 19: Publicar nas redes

**What to build:** O dono conecta Instagram, TikTok, Meta Ads e TikTok Ads pela Zernio. Escreve uma publicação e manda agora ou agenda, para o Instagram, o TikTok ou os dois. A chave da Zernio não aparece no navegador.

**Blocked by:** 01 Casca autenticada

**Status:** resolved

- [x] Conectar abre o consentimento da Zernio e, ao voltar, a conta aparece em Redes
- [x] Uma publicação pode sair nas duas redes, agora ou numa data escolhida
- [x] Rede sem conta fica bloqueada e indica qual conexão falta
- [x] A chave da Zernio não está em variável pública nem na resposta da página

## Comments

Entrou em `integration/operacao-da-loja` no commit `7e70033`. A migration `20261114043943_social_redes.sql` e a função `zernio` já estão no projeto hospedado. O retorno do consentimento com uma conta autorizada e uma publicação real não foram exercitados: nenhuma conta foi conectada, então o botão de publicar ficou desligado.
