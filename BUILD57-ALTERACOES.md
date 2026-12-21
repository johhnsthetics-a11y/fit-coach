# Build 57 - resumo das alteracoes

Base: CoachFitPro-FONTE-ATUALIZADO-BASE55-20261203.zip (build 54 auditada,
commit 0167e2aa). Nenhuma alteracao de comportamento; apenas numeracao,
versao publica, cache, workflow e testes correspondentes.

## Arquivos modificados

| Arquivo | Alteracao |
| --- | --- |
| src/App.jsx | Marcador publico build57-20261203 |
| public/version.txt | build57-20261203 |
| public/service-worker.js | Cache coach-fit-pro-workout-experience-build57-20261203; 53/54/55/56 removidas no activate |
| ios/App/App.xcodeproj/project.pbxproj | CURRENT_PROJECT_VERSION = 57 (4x); MARKETING_VERSION 1.0 |
| .github/workflows/coachfit-ios-testflight.yml | default "57", fallback '57', guarda IOS_BUILD >= 57 |
| scripts/ios-intro-offer-regression.test.mjs | current=build57; caches de teste com 53, 54, 55 e 56; asserts do workflow em 56 |
| scripts/ios-storekit-package.test.mjs | fallback '57'; IOS_BUILD >= 57; CURRENT_PROJECT_VERSION todos 57 |
| scripts/demo-mode-smoke.mjs | screenshot build57-demo-mobile.png |
| src/iosProductPresentation.js | headlinePrice/headlineLabel: fora do Brasil, o preco de destaque e o preco da App Store |
| src/NativeIosSubscriptionPanel.jsx | cartoes e resumo usam headlinePrice/headlineLabel |
| scripts/ios-product-pricing.test.mjs | assercoes do preco de destaque em BRL e USD |

## Correcao de preco fora do Brasil

Quando a App Store devolve preco em moeda diferente de BRL (por exemplo conta
US: US$ 7,99/mes e US$ 99,99/ano), o preco de destaque nos cartoes e no resumo
passa a ser o valor informado pela Apple, com o rotulo "Preco consultado na
App Store", sem a caixa "Preco informado pela sua App Store" (removida: repetia o
mesmo preco e nao existe no painel padrao da Apple). O mesmo vale para loja brasileira quando o valor BRL da Apple difere
do catalogo (ex.: R$ 43,90 em vez de R$ 49,90). O valor em reais do catalogo
continua disponivel apenas como referencia quando a loja cobra exatamente o
valor do catalogo. Isso evita mostrar R$ 49,90 como preco principal enquanto
a cobranca real e em dolares (risco de 2.3.1/3.1.2).

## Documentos

- ENTREGA-BUILD57.md - instrucoes para criar a branch e enviar.
- APP-REVIEW-BUILD57.md - notas em ingles para o App Review.
- LEIA-PRIMEIRO-HANDOFF-PARA-BUILD57.md - handoff reescrito para o estado atual.
- auditoria-entrega/build57-validation.log - saida completa da validacao.

## Fora do pacote

node_modules, dist, dist-ios, __qa-output, .git, backups e chaves locais.
