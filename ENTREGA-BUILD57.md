# Entrega build 1.0 (57) - Coach Fit Pro

Data: 2026-12-03
Base recebida: ZIP CoachFitPro-FONTE-ATUALIZADO-BASE55-20261203.zip
(branch release/ios54-review-compliance-20261203, commit 0167e2aa)
Este pacote: fonte pronta para a NOVA branch de build 57.

## Objetivo

Publicar uma build 1.0 (57) que corrija, de forma cirurgica, os pontos
apontados na rejeicao por guideline 5.6 (recursos "escondidos" do revisor)
e que esteja pronta para TestFlight. Nao houve reescrita do app: as
alteracoes sao numeracao, testes, workflow, versao publica e documentacao
de revisao. Todo o codigo funcional da base 54 foi preservado.

Importante: a build 54 ja foi enviada ao TestFlight. A build 55 foi preparada
mas nao enviada. A build 56 chegou a ser enviada, porem o binario testado
ainda exibia textos removidos deste pacote. O proximo upload deve ser 57.
Nao reenviar 54, 55 nem 56.
A causa especifica citada pela Apple na 5.6 nao foi confirmada por ela;
nenhum documento desta entrega afirma aprovacao garantida.

## O que mudou nesta branch (11 arquivos)

1. src/App.jsx - marcador publico build57-20261203 (linha ~243).
   Nenhuma logica alterada; o gate __WEB_ADMIN__ continua igual.
2. public/version.txt - build57-20261203.
3. public/service-worker.js - nome do cache da build 57
   (coach-fit-pro-workout-experience-build57-20261203); as builds 53/54/55/56
   entram na lista de caches antigos removidos no activate.
4. ios/App/App.xcodeproj/project.pbxproj - CURRENT_PROJECT_VERSION = 57
   nas 4 ocorrencias (App + extensoes). MARKETING_VERSION segue 1.0.
5. .github/workflows/coachfit-ios-testflight.yml - default "57",
   fallback '57', guarda IOS_BUILD >= 57, mensagens de build 54 ja
   enviada atualizadas.
6. scripts/ios-intro-offer-regression.test.mjs - current=build57, caches
   de teste e lista esperada de caches removidos incluem 53 e 54,
   asserts do workflow agora esperam 57.
7. scripts/ios-storekit-package.test.mjs - fallback '57',
   IOS_BUILD >= 57, CURRENT_PROJECT_VERSION todos 57.
8. scripts/demo-mode-smoke.mjs - screenshot build57-demo-mobile.png.

Tambem nesta versao do pacote: src/iosProductPresentation.js e
src/NativeIosSubscriptionPanel.jsx passaram a destacar o preco da App Store
quando a moeda nao e BRL (ver "Preco fora do Brasil" em
BUILD57-ALTERACOES.md). Assim o preco grande na tela e sempre o que a Apple
vai cobrar; o valor em reais do catalogo so aparece como referencia quando a
loja cobra exatamente esse valor. Confira tambem em App Store Connect se o
preco brasileiro de cada assinatura bate com R$ 49,90 / R$ 239,90 / R$ 359,00. Testes atualizados em scripts/ios-product-pricing.test.mjs.

Documentos novos: ENTREGA-BUILD57.md (este), APP-REVIEW-BUILD57.md
(notas em ingles para o revisor), BUILD57-ALTERACOES.md (changelog),
LEIA-PRIMEIRO-HANDOFF-PARA-BUILD57.md (reescrito para o estado atual).
Log completo de validacao em auditoria-entrega/build57-validation.log.

## Como criar a branch e enviar

Sugestao de nome: release/ios57-review-compliance-20261203

```
git checkout main            # ou a base atual do repositorio
git pull
git checkout -b release/ios57-review-compliance-20261203
# copiar o conteudo deste pacote sobre o repositorio (sem node_modules)
pnpm install --frozen-lockfile
pnpm typecheck && pnpm lint && pnpm test
pnpm test:ios-privacy && pnpm test:subscription && pnpm test:review-compliance
pnpm build:ios
git add -A
git commit -m "release: build iOS 1.0 (57) - conformidade App Review 5.6"
git push -u origin release/ios57-review-compliance-20261203
```

Depois, no GitHub Actions, rodar o workflow "CoachFit iOS TestFlight"
(workflow_dispatch) na branch acima:
- operation: verify (primeiro; gera archive sem assinatura, roda as
  auditorias de privacidade e o gate de admin no bundle)
- operation: testflight (somente apos o verify passar; faz o upload)
- version: 1.0, build_number: 57

Confirmar antes que 57 esta livre no App Store Connect.

## Validacao executada neste pacote (tudo exit 0)

- pnpm typecheck (checagem leve, nao e tsc completo)
- pnpm lint
- pnpm test - 555 testes, 0 falhas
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

## Preco em dolar e assinatura bloqueada no TestFlight

- Preco em US$: a App Store devolve o preco da loja da Apple ID usada no
  teste. Uma Apple ID dos EUA mostra US$ 7,99/mes e US$ 99,99/ano, mesmo que
  os produtos tenham preco no Brasil. Para ver R$ 49,90/239,90/359,00, teste
  com uma Apple ID brasileira. Confira em App Store Connect se o preco
  brasileiro de cada produto bate com o catalogo.
- "Assinatura retornada pela Apple esta vinculada a outra conta": a Apple ID
  de teste ja comprou esse plano antes com outra conta Coach Fit Pro. O
  plugin compara o appAccountToken da transacao com a conta logada e bloqueia
  de proposito. Para testar compra nova, crie um Sandbox Apple ID novo em
  App Store Connect > Usuarios e Acesso > Sandbox, ou apague e recrie o
  tester (isso zera o historico), ou entre na conta Coach Fit Pro que fez a
  compra original e use "Restaurar compras".

## O que nao fazer

- Nao reenviar a build 54.
- Nao usar as copias historicas (GITHUB/, src-App.jsx) para substituir
  src/App.jsx.
- Nao executar SQL, migracoes ou testes contra producao por estarem no
  pacote. Esta entrega nao autoriza alteracoes no banco.
- Nao fazer deploy web, alterar main ou liberar o app para publico sem
  aprovacao do dono.
- Nao afirmar 10/10, ausencia total de bugs ou aprovacao garantida.
