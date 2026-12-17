# Livina OpenLauncher — integração isolada

Esta branch é um projeto de teste separado. Não substitui nem altera o launcher Livina de produção em `main`.

## Base
- Projeto upstream: https://github.com/dw2lam/openlauncher
- Versão de origem: v0.0.5
- Licença: MIT; aviso e condições preservados em `LICENSE-MIT.txt`.
- Fonte upstream baixada no workflow de build.

## Compatibilidade alvo
- minSdk 21 (mantido).
- targetSdk 29 para a multimídia Android 10/API 29.
- applicationId isolado: `br.com.livinapainel.openlauncher`.
- APK debug universal, sem filtro ABI.

## Etapa A
O workflow `.github/workflows/openlauncher-livina.yml` baixa a tag upstream, aplica o identificador isolado e gera APK instalável. O primeiro build cria uma chave debug persistida pelo cache do GitHub Actions para reutilizar a mesma assinatura nos builds seguintes. Como o cache pode expirar, uma chave de assinatura permanente deverá ser configurada antes da distribuição final.

As etapas de layout, mapa, Saúde do Livina e saudação só começam depois de confirmar a instalação desta etapa.
