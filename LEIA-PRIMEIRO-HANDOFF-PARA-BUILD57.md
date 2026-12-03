# Coach Fit Pro - fonte pronta para a build 1.0 (57)

Data: 2026-12-03
Base: release/ios54-review-compliance-20261203 (commit 0167e2aa)
Status: numeracao 57 aplicada, validacao completa verde, pronto para branch
Branch sugerida: release/ios57-review-compliance-20261203

## Estado exato

Este ZIP contem o codigo-fonte atualizado, NAO um IPA ou archive instalavel.
O projeto e o workflow ja estao em 1.0 (57): CURRENT_PROJECT_VERSION = 57
(4 ocorrencias), workflow com default "57" e guarda IOS_BUILD >= 57,
version.txt e service-worker em build57-20261203.
A build 54 ja foi enviada ao TestFlight e NAO contem as ultimas correcoes
de manifesto e galeria. As builds 55 e 56 foram preparadas; a 56 foi enviada, mas o binario testado
ainda exibia textos removidos deste pacote. O proximo upload precisa ser 57.
Nao reenviar 54, 55 nem 56.
Nenhum upload, nova branch ou alteracao de producao foi feito nesta entrega.

## O que preservar

- Separacao do bundle iOS: sem admin web, previa comercial ou checkout externo
  (gate __WEB_ADMIN__ + checagem de artefato com 18 marcadores).
- Demo publica isolada das contas reais e do backend, com planos visiveis sem
  compra, em sessionStorage, com recarga ao alternar modo.
- Verificacao de compras e vinculo entre assinatura e conta, sem liberar acesso
  apenas pelo clique no botao ou por uma compra pertencente a outra conta.
- PrivacyInfo.xcprivacy proprio, ligado ao target App como recurso.
- NSPhotoLibraryUsageDescription e permissoes existentes de camera/microfone.
- Scripts de auditoria do bundle, recursos e permissoes compilados.
- Funcionalidade administrativa e comercial da versao web.

## Como gerar a branch

```
git checkout main && git pull
git checkout -b release/ios57-review-compliance-20261203
# aplicar este pacote sobre o repositorio (sem node_modules)
pnpm install --frozen-lockfile
pnpm typecheck && pnpm lint && pnpm test
pnpm test:ios-privacy && pnpm test:subscription && pnpm test:review-compliance
pnpm build:ios
git add -A
git commit -m "release: build iOS 1.0 (57) - conformidade App Review 5.6"
git push -u origin release/ios57-review-compliance-20261203
```

Depois: GitHub Actions > CoachFit iOS TestFlight > Run workflow
- operation verify (macOS, archive sem assinatura + auditorias)
- operation testflight (somente com verify verde)
- version 1.0, build_number 57

## Evidencia ja obtida nesta maquina (Linux, sem Xcode)

- pnpm typecheck, pnpm lint, pnpm build:ios: exit 0.
- 555 testes principais; 6 de privacidade iOS; 139 de assinatura;
  5 de conformidade de revisao; 8 de smoke da demo. Todos passaram.
- Smoke da demo: 15 telas, guia com 14 funcoes, previa do aluno, recarga,
  saida para login, 0 erros de console, sem requisicoes ao backend.
- dist-ios com 7 arquivos; gate de admin: adminMarkers 0.
- Varredura em dist-ios/assets/*.js: 0 para pagamento.coachfitpro, cartpanda,
  lastlink, preview=vendas, Admin Master, admin-master,
  admin-affiliate-finance, salesPreview, cartpandaCheckoutPlans.
- Log completo: auditoria-entrega/build57-validation.log.
- Archive Release iPhoneOS e auditoria do App.app compilado NAO puderam ser
  refeitos aqui; o verify do workflow em macOS e obrigatorio antes do upload.

## Pendencias para outra IA / dono

1. TN3181: os manifestos empacotados por Capacitor.framework e
   Cordova.framework (capacitor-swift-pm 8.5.3) tem NSPrivacyAccessedAPITypes
   vazio. O script de auditoria apenas avisa (nao falha). As fontes iOS do
   Capacitor 8.5.3 revisadas nao usam UserDefaults, systemUptime,
   attributesOfItem nem volumeAvailableCapacity. Nao editar node_modules nem
   inventar motivos; registrar como caracteristica do upstream e revisitar
   quando o Capacitor publicar manifestos preenchidos.
2. Conciliar coleta de dados com as declaracoes no App Store Connect. O
   formulario NAO foi acessado nesta auditoria.
3. Executar o verify do workflow em macOS (archive + auditorias do bundle)
   antes de testflight. Confirmar que 57 esta livre.
4. Teste fisico em iPhone/iPad, conforme checklist abaixo.
5. Devolver o resultado do verify/testflight e o ZIP fonte final para
   integracao. Nao fazer deploy, migracoes ou envio autonomo.

## Teste fisico ainda obrigatorio

O dono tem iPhone/iPad, sem Mac. Os testes abaixo ainda NAO foram realizados.
Depois de integrar e validar a build 57, combinar a distribuicao TestFlight
para testes, separadamente do envio para revisao final da App Store.

- Camera: permitir, capturar, salvar, cancelar e negar.
- Galeria: escolher imagem, acesso limitado, cancelar e negar.
- Demo: entrar, consultar planos, sair sem misturar dados com conta real.
- Compra sandbox: painel Apple, sucesso e acesso confirmado pelo servidor.
- Cancelar compra: nao liberar acesso. Cancelar renovacao: preservar periodo valido.
- Restaurar compra: vinculo correto; tratar conta sem compra ativa.
- Trocar conta: nao transferir dados nem assinatura de outro usuario.

Nao declarar 10/10, ausencia total de bugs ou garantia de aprovacao Apple.
A causa especifica apontada pela Apple na rejeicao 5.6 nao foi confirmada.

## Estrutura e exclusoes

Usar src/, scripts/, ios/, plugins/ e configuracoes da raiz como projeto principal.
Ha copias historicas versionadas (por exemplo GITHUB/ e src-App.jsx): nao usa-las
para substituir src/App.jsx. Ler os testes de alinhamento antes de sincronizar copias.
dist/, dist-ios/ e __qa-output/ foram excluidos do ZIP. Gerar dist-ios novamente.
.git, node_modules, backups locais, chaves de assinatura e credenciais privadas
locais nao foram incluidos. .env.production contem configuracao PUBLICA do cliente.
Logs e resultado da auditoria estao em auditoria-entrega/.

Nao executar scripts SQL, testes de banco ou migracoes contra producao apenas
porque estao no pacote. Esta entrega nao autoriza alteracoes no banco.
