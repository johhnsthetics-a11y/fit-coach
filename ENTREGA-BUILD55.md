# Entrega build 1.0 (55) - Coach Fit Pro

Data: 2026-12-03
Base recebida: ZIP CoachFitPro-FONTE-ATUALIZADO-BASE55-20261203.zip
(branch release/ios54-review-compliance-20261203, commit 0167e2aa)
Este pacote: fonte pronta para a NOVA branch de build 55.

## Objetivo

Publicar uma build 1.0 (55) que corrija, de forma cirurgica, os pontos
apontados na rejeicao por guideline 5.6 (recursos "escondidos" do revisor)
e que esteja pronta para TestFlight. Nao houve reescrita do app: as
alteracoes sao numeracao, testes, workflow, versao publica e documentacao
de revisao. Todo o codigo funcional da base 54 foi preservado.

Importante: a build 54 ja foi enviada ao TestFlight. Nao reenviar 54.
A causa especifica citada pela Apple na 5.6 nao foi confirmada por ela;
nenhum documento desta entrega afirma aprovacao garantida.

## O que mudou nesta branch (8 arquivos)

1. src/App.jsx - marcador publico build55-20261203 (linha ~243).
   Nenhuma logica alterada; o gate __WEB_ADMIN__ continua igual.
2. public/version.txt - build55-20261203.
3. public/service-worker.js - nome do cache da build 55
   (coach-fit-pro-workout-experience-build55-20261203); as builds 53/54
   entram na lista de caches antigos removidos no activate.
4. ios/App/App.xcodeproj/project.pbxproj - CURRENT_PROJECT_VERSION = 55
   nas 4 ocorrencias (App + extensoes). MARKETING_VERSION segue 1.0.
5. .github/workflows/coachfit-ios-testflight.yml - default "55",
   fallback '55', guarda IOS_BUILD >= 55, mensagens de build 54 ja
   enviada atualizadas.
6. scripts/ios-intro-offer-regression.test.mjs - current=build55, caches
   de teste e lista esperada de caches removidos incluem 53 e 54,
   asserts do workflow agora esperam 55.
7. scripts/ios-storekit-package.test.mjs - fallback '55',
   IOS_BUILD >= 55, CURRENT_PROJECT_VERSION todos 55.
8. scripts/demo-mode-smoke.mjs - screenshot build55-demo-mobile.png.

Documentos novos: ENTREGA-BUILD55.md (este), APP-REVIEW-BUILD55.md
(notas em ingles para o revisor), BUILD55-ALTERACOES.md (changelog),
LEIA-PRIMEIRO-HANDOFF-PARA-BUILD55.md (reescrito para o estado atual).
Log completo de validacao em auditoria-entrega/build55-validation.log.

## Como criar a branch e enviar

Sugestao de nome: release/ios55-review-compliance-20261203

```
git checkout main            # ou a base atual do repositorio
git pull
git checkout -b release/ios55-review-compliance-20261203
# copiar o conteudo deste pacote sobre o repositorio (sem node_modules)
pnpm install --frozen-lockfile
pnpm typecheck && pnpm lint && pnpm test
pnpm test:ios-privacy && pnpm test:subscription && pnpm test:review-compliance
pnpm build:ios
git add -A
git commit -m "release: build iOS 1.0 (55) - conformidade App Review 5.6"
git push -u origin release/ios55-review-compliance-20261203
```

Depois, no GitHub Actions, rodar o workflow "CoachFit iOS TestFlight"
(workflow_dispatch) na branch acima:
- operation: verify (primeiro; gera archive sem assinatura, roda as
  auditorias de privacidade e o gate de admin no bundle)
- operation: testflight (somente apos o verify passar; faz o upload)
- version: 1.0, build_number: 55

Confirmar antes que 55 esta livre no App Store Connect.

## Validacao executada neste pacote (tudo exit 0)

- pnpm typecheck (checagem leve, nao e tsc completo)
- pnpm lint
- pnpm test - 554 testes, 0 falhas
- pnpm test:ios-privacy - 6 testes
- pnpm test:subscription - 138 testes
- pnpm test:review-compliance - 5 testes
- pnpm test:demo-mode - 8 testes; 15 telas, guia com 14 funcoes, previa
  do aluno, recarga e saida da demo, 0 erros de console, nenhuma
  requisicao ao backend durante a demo, dados reais preservados
- pnpm build:ios - dist-ios com 7 arquivos JS/HTML, gate de admin:
  adminMarkers 0
- Varredura de dist-ios/assets/*.js: 0 ocorrencias de
  pagamento.coachfitpro, cartpanda, lastlink, preview=vendas,
  "Admin Master", admin-master, admin-affiliate-finance, salesPreview,
  cartpandaCheckoutPlans

Nao foi possivel gerar archive/ipa neste ambiente Linux; o verify do
workflow (macOS) e a etapa obrigatoria antes do upload.

## Pendencias que continuam abertas (para o dono / outra IA)

1. TN3181 - os manifestos de privacidade empacotados por
   Capacitor.framework e Cordova.framework (capacitor-swift-pm 8.5.3)
   tem NSPrivacyAccessedAPITypes vazio. O script de auditoria apenas
   emite aviso; o gate nao falha. As fontes iOS do Capacitor 8.5.3
   revisadas nao usam UserDefaults, systemUptime, attributesOfItem nem
   volumeAvailableCapacity. Recomendacao: nao editar node_modules nem
   inventar motivos de uso; registrar como caracteristica do upstream
   e revisitar quando o Capacitor publicar manifestos preenchidos.
   O manifesto proprio do app (ios/App/App/PrivacyInfo.xcprivacy) esta
   ligado ao target App e nao declara APIs desnecessarias.
2. Formulario de privacidade do App Store Connect: precisa ser
   conciliado manualmente pelo dono com a coleta real. Nao foi acessado.
3. Teste fisico em iPhone/iPad (sem Mac): camera, galeria, demo,
   compra sandbox, cancelamento, restauracao e troca de conta. Ver
   checklist abaixo.
4. Credenciais de revisao (profissional, aluno, parceiro) e uma conta
   sem assinatura ativa para testar compra nova, em App Review
   Information - nunca no repositorio.

## Checklist de teste fisico (antes de submeter a revisao)

- Camera: permitir, capturar, salvar, cancelar e negar permissao.
- Galeria: escolher imagem, acesso limitado, cancelar e negar.
- Demo: entrar pelo botao "Explorar demonstracao", consultar os planos
  (compra/restauracao desabilitadas), sair sem misturar dados com a
  conta real e sem chamadas ao backend.
- Compra sandbox: painel Apple, sucesso e acesso liberado apenas apos
  verificacao no servidor.
- Cancelar compra: nao liberar acesso. Cancelar renovacao: manter o
  periodo valido.
- Restaurar compra: vinculo correto com a conta; tratar conta sem
  compra ativa.
- Trocar conta: nao herdar dados nem assinatura de outro usuario.
- Sem rede: estados de erro sem travar o app.

## O que nao fazer

- Nao reenviar a build 54.
- Nao usar as copias historicas (GITHUB/, src-App.jsx) para substituir
  src/App.jsx.
- Nao executar SQL, migracoes ou testes contra producao por estarem no
  pacote. Esta entrega nao autoriza alteracoes no banco.
- Nao fazer deploy web, alterar main ou liberar o app para publico sem
  aprovacao do dono.
- Nao afirmar 10/10, ausencia total de bugs ou aprovacao garantida.
