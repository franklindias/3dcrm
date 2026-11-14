# 20: Métricas e anúncios em leitura

**What to build:** O dono abre Redes e vê métricas de post, seguidores e o gasto e o resultado dos anúncios já guardados. A tela não busca a Zernio na hora. Sem conta conectada, não mostra zero como se fosse medição. Não dá para criar campanha.

**Blocked by:** 19 Publicar nas redes

**Status:** resolved

- [x] Os números mostrados são os já guardados
- [x] Abrir a tela não chama a Zernio
- [x] Sem conta, a tela diz o que falta conectar
- [x] Não há ação de criar, pausar ou impulsionar campanha

## Comments

Entrou em `integration/operacao-da-loja` no commit `010d7fe`. A migration `20261114051615_metric_snapshots.sql` e a função `zernio` já estão no projeto hospedado. O webhook recusa a chamada enquanto `ZERNIO_WEBHOOK_SECRET` não existir nos secrets. A abertura da tela não depende desse secret.
