# Build 55 - resumo das alteracoes

Base: CoachFitPro-FONTE-ATUALIZADO-BASE55-20261203.zip (build 54 auditada,
commit 0167e2aa). Nenhuma alteracao de comportamento; apenas numeracao,
versao publica, cache, workflow e testes correspondentes.

## Arquivos modificados

| Arquivo | Alteracao |
| --- | --- |
| src/App.jsx | Marcador publico build55-20261203 |
| public/version.txt | build55-20261203 |
| public/service-worker.js | Cache coach-fit-pro-workout-experience-build55-20261203; 53/54 removidas no activate |
| ios/App/App.xcodeproj/project.pbxproj | CURRENT_PROJECT_VERSION = 55 (4x); MARKETING_VERSION 1.0 |
| .github/workflows/coachfit-ios-testflight.yml | default "55", fallback '55', guarda IOS_BUILD >= 55 |
| scripts/ios-intro-offer-regression.test.mjs | current=build55; caches de teste com 53 e 54; asserts do workflow em 55 |
| scripts/ios-storekit-package.test.mjs | fallback '55'; IOS_BUILD >= 55; CURRENT_PROJECT_VERSION todos 55 |
| scripts/demo-mode-smoke.mjs | screenshot build55-demo-mobile.png |

## Documentos

- ENTREGA-BUILD55.md - instrucoes para criar a branch e enviar.
- APP-REVIEW-BUILD55.md - notas em ingles para o App Review.
- LEIA-PRIMEIRO-HANDOFF-PARA-BUILD55.md - handoff reescrito para o estado atual.
- auditoria-entrega/build55-validation.log - saida completa da validacao.

## Fora do pacote

node_modules, dist, dist-ios, __qa-output, .git, backups e chaves locais.
