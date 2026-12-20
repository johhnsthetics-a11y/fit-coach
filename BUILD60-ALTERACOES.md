# Build 60 — resumo das alterações

Base: código da build 57/59 (pasta `incoming-build57\CoachFitPro`, branch `release/ios54-review-compliance-20261203`, commit 0167e2aa).
Versão 1.0, build 60, marcador público `coach-fit-pro-workout-experience-build60-20261207`.

Diferente das builds 54 a 59, esta é a primeira que altera o produto: o modo demonstração e a área de parceiros saem do aplicativo iOS, e os testes passam a garantir que nenhuma função dependa de conta especial ou modo paralelo.

## Arquivos modificados (14) e removidos (2)

| Arquivo | Alteração |
| --- | --- |
| `src/App.jsx` | Demonstração removida (import, estado, funções, tela de login, selo, banner, bloco de assinatura demo, ramo de logout e de ações da equipe); `onDemo` eliminado; comissões de parceiros fora do app iOS (menu, guarda de rota e renderização); "Próxima cobrança" sempre visível no iOS; marcador build60 |
| `src/FeatureGuide.jsx` | Reescrito: 14 telas navegáveis, sem demonstração, sem botões desabilitados, sem "Somente parceiros", sem menção a administração |
| `src/NativeIosSubscriptionPanel.jsx` | `demoMode` removido; um único caminho de compra e restauração |
| `src/supabaseApi.js` | `supabaseEnabled` virou constante; `setSupabaseRuntimeEnabled` removido |
| `public/version.txt` | `coach-fit-pro-workout-experience-build60-20261207` |
| `public/service-worker.js` | Cache da build 60; builds anteriores na lista de caches removidos |
| `ios/App/App.xcodeproj/project.pbxproj` | `CURRENT_PROJECT_VERSION = 60` nas 4 ocorrências; `MARKETING_VERSION = 1.0` |
| `.github/workflows/coachfit-ios-testflight.yml` | default 60, fallback `'60'`, guarda `IOS_BUILD >= 60` |
| `package.json` | Sem `test:demo-mode` |
| `scripts/review-compliance.test.mjs` | 8 testes de conformidade 5.6 (demo, backend, guia, navegação, assinatura, rotas internas, comissões) |
| `scripts/ios-storekit-package.test.mjs` | Espera build 60 |
| `scripts/ios-intro-offer-regression.test.mjs` | Cache da build 60; build 57 na lista de caches antigos |
| `scripts/ios-purchase-verification.test.mjs` | Asserções do painel sem `demoMode` |
| `scripts/ios-subscription-browser.mjs` | Harness sem a prop `demoMode` |
| `src/demoWorkspace.js` | **Removido** |
| `scripts/demo-mode-smoke.mjs` | **Removido** |

## Detalhe das mudanças de produto

**Demonstração.** Não existe mais. A tela de login tem apenas "Entrar" e "Criar conta". O app não desliga o backend em nenhum caminho: `supabaseEnabled` é constante e depende só da configuração de ambiente. A biblioteca de exercícios usa sempre o mesmo armazenamento; a tela de configurações do treinador não tem mais o parágrafo sobre demonstração.

**Comissões de parceiros.** No app iOS, o item "Comissões" não aparece no menu, a rota antiga redireciona para a visão geral e a página não é renderizada nem entra no bundle iOS (o código ficou atrás do gate de compilação `__WEB_ADMIN__`, que é `false` no build iOS). O programa de afiliados continua na versão web. A tela "Assinatura" passou a aparecer para todo profissional no iOS, inclusive contas de parceiro, porque o iOS exige assinatura ativa da App Store.

**Notas de revisão.** As notas da build 57 citavam ferramentas internas, "preview" e o que ficou fora do binário. As novas notas (`APP-REVIEW-BUILD60.md`) descrevem só o que o revisor encontra ao entrar com a conta de teste.

## Verificação executada

- `pnpm test`: 555 testes, 0 falhas (mesma contagem da build 57).
- `test:subscription`: 139 testes; `test:review-compliance`: 8; `test:professional-collaboration`: 26; `test:student-wellness`: 16; `test:chat-push`: 8; `test:workout-notifications`: 3; `test:security-session`: 16 + 4 (teste TypeScript executado com `--experimental-strip-types`, exigência da versão do Node local).
- `typecheck` e `lint` (theme-smoke + canonical-app-alignment) sem erro.
- `build:ios`: 7 arquivos, `adminMarkers: 0`.
- Varredura do `dist-ios`: 0 ocorrências de `Explorar demonstra`, `Somente parceiros`, `partnerAccess`, `preview=vendas`, `admin-master`, `admin-affiliate-finance`, `Admin Master`, `salesPreview`, `cartpanda`, `lastlink`. Os únicos "demo" restantes são textos como "demorou demais" e "Resumo demonstrativo" (prévia de dieta do profissional). "ISENTO PARA TESTES" e "Acesso de teste" continuam no bundle porque o mecanismo de acesso gratuito segue no produto — a conta de revisão não deve usá-lo.

## Documentos

- `ENTREGA-BUILD60.md` — branch, envio, checklist físico.
- `APP-REVIEW-BUILD60.md` — notas em inglês para o App Review.
- `LEIA-PRIMEIRO-HANDOFF-PARA-BUILD60.md` — resumo para continuidade.

## Fora do pacote

`node_modules`, `dist`, `dist-ios`, `__qa-output`, `.git`, `GITHUB/`, `auditoria-entrega`, `tools` e chaves locais.
