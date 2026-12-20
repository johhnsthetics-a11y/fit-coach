# Build 61 — resumo das alterações

Base: código da build 60 (cópia `build61\`, criada a partir de `build60\`).
Versão 1.0, build 61, marcador público `coach-fit-pro-workout-experience-build61-20261215`.

A build 61 não muda a funcionalidade. Ela fecha as brechas que sobraram no bundle iOS depois da build 60 e que se encaixam no padrão de "recursos escondidos" da diretriz 5.6: textos de liberação gratuita, preço promocional do site, chamadas de afiliados, configurações administrativas remotas e checkout externo do aluno. O mecanismo de acesso gratuito continua no banco e na versão web; no app iOS ele passa a mostrar textos neutros ("Acesso ativo"), sem dizer ao aluno que o acesso foi "concedido" ou "sem compra".

## O que o bundle da build 60 ainda continha

A build 60 foi compilada de novo para iOS sem alteração de código e o `dist-ios/assets/index-*.js` foi varrido. `adminMarkers: 0`: o componente `AdminStudentFreeAccess`, os RPCs `coachfit_*_student_free_access`, os relatórios admin do chat, o menu e a página de Comissões já não entravam no bundle. O que ainda aparecia:

| String | Onde estava no código |
| --- | --- |
| `apple_review`, `qa_fixture`, `manual_grant`, `courtesy` | `subscriptionPresentation.js` (lista de provedores de cortesia) |
| "Conta com acesso concedido", "concedido anteriormente" | `subscriptionPresentation.js` |
| "Acesso concedido sem compra", "não exige compra" | `NativeIosSubscriptionPanel.jsx` |
| "ISENTO PARA TESTES", "Acesso de teste", "Conta de validação", "Acesso gratuito para testes/autorizado", "Liberado para validação", "Revogável a qualquer momento", "Acesso autorizado" | `App.jsx` (labels do aluno com acesso gratuito) |
| "Começar por R$ 9,90" (2x), "Crie sua conta e ative o primeiro mês promocional..." | `App.jsx` (tela de login) |
| "O pagamento externo não é disponibilizado..." | `App.jsx` (área do aluno) |
| `coachfit_current_professional_is_affiliate`, `app_admin_settings?select`, `claim_affiliate_professional_referral`, `lead_events`, `create_student_checkout_session_by_invite` | `supabaseApi.js` |

## Arquivos modificados (18) e adicionados (1)

| Arquivo | Alteração |
| --- | --- |
| `src/App.jsx` | `FREE_ACCESS_LABELS` e `WEB_SALES_COPY` viram constantes `__WEB_ADMIN__ ? {textos web} : {textos neutros}`; links de Privacidade, Termos e Suporte na tela de login; marcador build61 |
| `src/supabaseApi.js` | 6 funções viram `export const X = __WEB_ADMIN__ ? async function ... : async function ... {stub neutro}`: verificação de afiliado, leitura e gravação de `app_admin_settings`, registro de indicação, evento de lead e checkout de aluno por convite |
| `src/subscriptionPresentation.js` | Título "Acesso ativo"; nota "Seu acesso está ativo e não exige compra durante sua validade."; ciclo vem do plano |
| `src/NativeIosSubscriptionPanel.jsx` | Textos neutros no resumo externo de acesso; sem "concedido" e sem "sem compra pela App Store" |
| `ios/App/App/PrivacyInfo.xcprivacy` | `NSPrivacyAccessedAPITypes`: UserDefaults (`CA92.1`) e timestamps de arquivo (`C617.1`) |
| `ios/App/App/Info.plist` | `armv7` removido |
| `ios/App/App.xcodeproj/project.pbxproj` | `CURRENT_PROJECT_VERSION = 61` nas 4 ocorrências |
| `.github/workflows/coachfit-ios-testflight.yml` | Default 61, fallback `'61'`, guarda `IOS_BUILD >= 61` |
| `public/version.txt` | `coach-fit-pro-workout-experience-build61-20261215` |
| `public/service-worker.js` | Cache da build 61 |
| `scripts/admin-build-artifact-check.mjs` | 11 marcadores novos obrigatórios no web; lista `iosNeutralAccessMarkers` proibida no iOS |
| `scripts/review-compliance-build61.test.mjs` | **Novo**: 7 testes (provedores de cortesia com texto neutro, funções gated, labels neutros, login com links, privacy manifest, Info.plist) |
| `package.json` | `test:review-compliance` inclui o teste novo |
| `scripts/ios-storekit-package.test.mjs`, `ios-intro-offer-regression.test.mjs`, `ios-subscription-browser.mjs`, `subscription-presentation.test.mjs`, `product-safety.test.mjs`, `professional-affiliate-referrals.test.mjs` | Esperam build 61, textos neutros e `__WEB_ADMIN__` |

## Verificação executada

| Verificação | Resultado |
| --- | --- |
| `pnpm test` (suíte principal) | 555 testes, 0 falhas |
| `test:subscription` | 139 testes, 0 falhas |
| `test:review-compliance` | 15 testes, 0 falhas |
| `test:ios-privacy` | 5 testes, 0 falhas |
| `admin-build-separation.test.mjs` (builds reais ios e web) | 5 testes, 0 falhas |
| `typecheck` | OK |
| `lint` | 6 testes, 0 falhas |
| `build:ios` | 7 arquivos, `adminMarkers: 0` |
| `build` (web) | OK |

Varredura do `dist-ios` da build 61: zero ocorrências de todas as strings da tabela acima, de `Cartpanda`, `lastlink`, `pagamento.coachfitpro`, `Admin Master`, `ADMIN MASTER`, `cortesia`, `armv7` e `UIRequiredDeviceCapabilities`. Presentes como esperado: "Acesso ativo" (9x), "Fale com seu profissional para ativar este acesso", "Seu acesso está ativo e não exige compra durante sua validade". Os identificadores de provedor (`apple_review`, `qa_fixture`, `manual_grant`, `courtesy`) continuam no código porque são valores do banco; não aparecem como texto de tela. A única ocorrência de "R$ 9,90" é o preço da oferta introdutória do StoreKit no Brasil (`iosBrazilPlanPriceReference.js`), que é legítima.

Não foi gerado archive/ipa aqui: o verify do workflow em macOS é a etapa obrigatória antes do upload.

## Documentos

- `ENTREGA-BUILD61.md` — branch, envio, checklist físico.
- `APP-REVIEW-BUILD61.md` — notas em inglês para o App Review.
- `LEIA-PRIMEIRO-HANDOFF-PARA-BUILD61.md` — resumo para continuidade.
- `ANALISE-APP-STORE-REJEICAO.md` — relatório de diretrizes, com a seção de atualização após medir o bundle.

## Fora do pacote

`node_modules`, `dist`, `dist-ios`, `__qa-output`, `.git`, `GITHUB/`, `auditoria-entrega`, `tools` e chaves locais.
