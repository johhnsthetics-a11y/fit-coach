# Coach Fit Pro — Análise das diretrizes da App Store: o que pode estar causando a rejeição

**Autor:** Manus AI · **Data:** 15/12/2026 · **Base de código analisada:** build 60 (`build60/`)

## Veredito

A Apple não nomeou tela, recurso nem build na mensagem de 5.6. Por isso, nenhuma análise de código consegue provar a causa. O que dá para fazer é identificar, no próprio app, os padrões que a Apple e a comunidade de desenvolvedores descrevem como gatilhos de "recursos escondidos ou não documentados". Este relatório lista esses gatilhos em ordem de risco. Não é garantia de aprovação em nenhuma das correções.

Conclusão principal: **o risco maior não está na tela de login nem na página inicial.** No iOS, o login aparece direto, sem a landing de vendas (`App.jsx:6441`), o que responde à sua dúvida anterior. O risco está em quatro vestígios que sobraram no app iOS:

1. A conta de revisão é cortesia (`apple_review`) e o painel de assinatura mostra a ela textos como "Conta com acesso concedido" e "Este acesso foi concedido anteriormente, não representa uma compra pela App Store".
2. O vocabulário de liberação gratuita ainda está no bundle iOS: "Conta com acesso concedido", "concedido anteriormente", "Acesso concedido sem compra", "ISENTO PARA TESTES", "Acesso de teste", "Conta de validação", "Liberado para validação" e "Acesso gratuito para testes/autorizado".
3. O código de vendas com preços em reais ("Começar por R$ 9,90") continua no bundle iOS, apenas oculto em tempo de execução por `isNativeIosApp()`/`isLoginRoute`.
4. O bundle iOS ainda contém chamadas de afiliados, configurações administrativas remotas (`app_admin_settings`), eventos de lead e criação de checkout externo do aluno, além da mensagem "o pagamento externo não é disponibilizado".

Os itens 2 a 4 são exatamente o padrão que a Apple descreve como "recursos escondidos" (diretriz 2.5.19 e 5.6) [1]. A Apple informou que rejeitou mais de 22.000 envios em 2025 por recursos ocultos ou não documentados e que usa aprendizado de máquina para "analisar semelhança de apps e sinalizar mudanças potencialmente problemáticas em atualizações" [2]. Não há como confirmar se esse foi o gatilho, mas é o padrão mais compatível com o texto da rejeição.

A restrição que você colocou continua valendo: a conta de revisão não deve ser convertida em assinatura paga falsa. As recomendações abaixo preservam isso.

## Achados por risco

| # | Risco | Evidência no código (build 60) | Diretriz provável | Ação |
|---|---|---|---|---|
| 1 | Conta de revisão mostra acesso especial | `subscriptionPresentation.js:90` (`apple_review`, `qa_fixture`, `manual_grant`, `courtesy`, `courtesy_grant`); `NativeIosSubscriptionPanel.jsx:152, 254–323` ("Conta com acesso concedido", "Acesso concedido sem compra pela App Store") | 2.5.19, 5.6 | Texto neutro ("Acesso ativo") e nota no App Review explicando que é cortesia administrativa; usar a conta `appletestedev` como prova do fluxo de compra real |
| 2 | Chamadas de afiliados, configurações remotas, leads e checkout externo do aluno no bundle iOS | Medido no `dist-ios` da build 60: `coachfit_current_professional_is_affiliate`, `app_admin_settings?select`, `claim_affiliate_professional_referral`, `lead_events`, `create_student_checkout_session_by_invite` presentes (`supabaseApi.js`). Os RPCs de acesso grátis e o componente `AdminStudentFreeAccess` já eram removidos pelo rollup | 2.5.19, 5.6, 2.5.2 | Gate `__WEB_ADMIN__` nas funções (feito na build 61) |
| 3 | Landing de vendas e checkout web (R$ 9,90) presentes no bundle iOS | `App.jsx:241, 300` (checkout Cartpanda só em web), mas `App.jsx:6120, 6135, 6472, 6832, 7246` (preços e CTA) ficam em `LoginScreen` e não são compilados fora; ocultos apenas por `isLoginRoute`/`nativeIosApp` (`:6045, 6441`) | 3.1.1, 3.1.3, 2.5.19 | Mover o bloco de vendas para componente carregado só em web |
| 4 | Labels de isenção visíveis ao aluno | `App.jsx:22606` ("Acesso de teste"), `:22616` ("ISENTO PARA TESTES"), `:22635` ("Conta de validação") | 2.5.19, 5.6 | Textos neutros no ramo iOS (feito na build 61) |
| 5 | Lógica de afiliado ainda referenciada no bundle iOS | Correção após medir o bundle: menu, rota e página de Comissões já ficavam fora do build iOS (`__WEB_ADMIN__`). O que sobrava eram chamadas de dados de afiliado em `supabaseApi.js` e a verificação de plano sem compra no painel nativo | 2.5.19 | Gate `__WEB_ADMIN__` nas funções (feito na build 61) |
| 6 | Mensagem sobre pagamento externo do aluno | `App.jsx:20738–20742`, `:22467–22489` ("O pagamento externo não é disponibilizado dentro do aplicativo para iPhone") | 3.1.3, 5.6 | Ocultar o fluxo inteiro no iOS, sem texto que mencione pagamento fora do app |
| 7 | Sem link de privacidade na tela de login iOS | `LoginScreen` sem Termos/Privacidade; footer só na landing web (`App.jsx:7586`) | 5.1.1(i) [1] | Link visível na tela de login e nas configurações |
| 8 | Privacy manifest sem `NSPrivacyAccessedAPITypes` | `PrivacyInfo.xcprivacy` (só `NSPrivacyCollectedDataTypes`) | Requisitos de privacy manifest | Declarar UserDefaults/arquivos usados pelo Capacitor; costuma gerar aviso ITMS, não rejeição |
| 9 | `UIRequiredDeviceCapabilities: armv7` | `Info.plist` | 2.1 completude | Remover a chave (obsoleta) |
| 10 | Notas de revisão citam 4 contas, duas delas com e-mail "revisao.apple"/"example.com" | `NOTAS-APP-REVIEW-BUILD60-PARA-COLAR.txt` | 2.3.1(a) [1] | Manter as notas específicas; citar que a conta principal é cortesia e que a de compra é `appletestedev` |

O que está correto e deve ser preservado: `capacitor.config.json` não usa `server.url`, então o app carrega conteúdo empacotado e não um site remoto [3][4]; a exclusão de conta existe no app (`App.jsx:22541`, `5.1.1(v)`); o chat tem denúncia de mensagem e de contato (`ChatSafetyControls.jsx:32`, `ChatTimeline.jsx:90`); não há ATT nem rastreamento (`NSPrivacyTracking` = false, nenhuma string `ATTrackingManager`); o checkout Cartpanda não entra no bundle iOS (`App.jsx:241, 300`).

## Por que esses itens pesam mais

A rejeição 5.6 fala em "recursos que parecem ter sido intencionalmente escondidos durante a revisão". O guia da Apple exige que a funcionalidade fique clara para o usuário final e para o App Review e proíbe recursos ocultos, dormentes ou não documentados, inclusive por ofuscação [1]. Fontes da comunidade descrevem o mesmo padrão para apps híbridos (Capacitor/WebView): telas que só existem por trás de flags, checagens de papel/região/dispositivo que o revisor não consegue alcançar e recursos ocultos por código de tempo de execução [3][4]. A Apple pede que as notas descrevam cada recurso com especificidade e digam como chegar a qualquer coisa protegida por compra, papel ou região [1][5]. Também pede não reenviar o mesmo binário com mudança de número de build: a resposta deve vir antes do envio e listar as mudanças tela por tela [4][5].

Três observações complementares. A Apple sugere que apps que copiam outros apps ou parecem genéricos podem ser rejeitados por 4.3 ou 4.2.6; a tela de login é a que mais se parece entre apps gerados por IA, e a Apple mede semelhança [2][5]. O painel de assinatura exibido ao revisor, com "acesso concedido", é justamente o tipo de tela que um revisor relata como "escondida". E a mensagem de pagamento externo do aluno (item 6) sugere, dentro do app iOS, que existe um pagamento fora da App Store.

## O que fazer, em ordem

**P0, antes de qualquer novo envio.** Remover do bundle iOS o bloco de vendas com preços e o sistema de acesso grátis/afiliados/configurações remotas (itens 2 e 3), com `__WEB_ADMIN__` em `import` e `render`. Depois, gerar o build iOS e confirmar com `strings` no `.ipa` que não sobram textos como "R$ 9,90", "Começar por", "coachfit_grant_student_free_access", "app_admin_settings", "affiliate" e "comissoes". Na build 61 essa checagem foi feita no `dist-ios` recém-gerado e no bundle da build 60, compilado de novo para comparação (ver a seção de atualização no fim).

**P0, sem quebrar sua restrição.** Trocar o texto do painel para "Acesso ativo", sem "concedido" e sem a frase sobre não representar compra. Em "Notas do App Review", dizer: "Esta conta é cortesia administrativa; o fluxo de compra real está documentado com a conta `appletestedev`". Isso mantém a verdade e remove o sinal de tela escondida.

**P1.** Remover os labels de isenção no iOS (item 4), a lógica de comissões em runtime (item 5) e o fluxo de checkout externo do aluno (item 6). Adicionar o link de privacidade e de termos na tela de login e nas configurações (item 7). Corrigir o privacy manifest (item 8) e o `Info.plist` (item 9).

**P1, metadata.** Conferir na App Store Connect, que não consigo acessar, se a descrição, os textos promocionais ou as capturas mencionam "R$ 9,90", "primeiro mês", afiliados ou comissões. A diretriz 2.3.1 e a 3.1.2(c) exigem que a descrição corresponda ao que o app oferece e a 2.3.3 exige capturas mostrando o app em uso [1]. Os preços do iOS vêm do StoreKit; qualquer preço diferente na descrição é inconsistência.

**Antes de reenviar.** Responder no Resolution Center e depois enviar um build novo (não o mesmo binário). A resposta deve listar, tela por tela, o que mudou desde a build 59/60 e dizer que o revisor pode entrar com a conta de compra. O texto de resposta B em `RESPOSTA-RESOLUTION-CENTER.md` já segue essa linha.

## O que não dá para afirmar e o que falta

Não é possível afirmar qual tela a Apple viu. Se você colar aqui o texto da nova rejeição (a data, o número de build e qualquer anexo), eu ajusto a ordem de prioridade. Falta uma evidência: o teste no TestFlight com a conta `revisao.apple`, para confirmar se o painel abre com os dados de exemplo ou mostra a tela de planos. Registro ativo no Supabase não comprova comportamento no aparelho.

## Atualização: o que o bundle da build 60 continha de fato

Depois deste relatório, a build 60 foi compilada de novo para iOS (`node scripts/build-ios.mjs`, sem alterar o código) e o `dist-ios/assets/index-*.js` foi varrido. O resultado corrige duas afirmações acima:

- O sistema administrativo de acesso grátis **já não estava** no bundle iOS. O rollup removeu o componente `AdminStudentFreeAccess`, os RPCs `coachfit_*_student_free_access` e a lista de relatórios do chat admin, porque nenhum caminho do app iOS os usa. O `adminMarkers` do gate de build deu 0.
- O menu e a página de Comissões também já ficavam fora do build iOS. O que sobrava eram as chamadas de dados de afiliado, de `app_admin_settings`, de `lead_events` e do checkout externo do aluno, além do vocabulário de liberação ("concedido", "ISENTO PARA TESTES", "Conta de validação") e de "Começar por R$ 9,90" duas vezes.

Ou seja, o risco medido estava menos no código administrativo e mais nos textos e nas chamadas que sobravam no arquivo `.js`. A build 61 fecha essas brechas com gates de compilação `__WEB_ADMIN__` e textos neutros, e o gate de build passou a falhar se qualquer uma dessas strings voltar ao bundle iOS. Medição final da build 61: zero ocorrências de todas as strings acima no `dist-ios`; a única ocorrência de "R$ 9,90" que resta é o preço da oferta introdutória do StoreKit no Brasil, que é legítima.

## Referências

[1]: https://developer.apple.com/app-store/review/guidelines/ "Apple — App Store Review Guidelines (2.3.1, 2.3.3, 2.5.19, 3.1.1, 3.1.2, 3.1.3, 4.2, 5.1.1, 5.6)"
[2]: https://www.apple.com/newsroom/2026/05/the-app-store-stopped-over-2-point-2-billion-usd-in-fraudulent-transactions-in-2025/ "Apple Newsroom — The App Store stopped over $2.2 billion in fraudulent transactions in 2025 (20/05/2026)"
[3]: https://dev.to/melucifer/rejected-under-guideline-56-for-hidden-features-with-no-feature-named-a-checklist-for-capacitor-9fi "dev.to — Rejected under guideline 5.6 for hidden features, with no feature named: a checklist for Capacitor"
[4]: https://www.appsubmitter.io/blog/webview-app-rejected-guideline-5-6/ "Appsubmitter — WebView app rejected under guideline 5.6"
[5]: https://blog.despia.com/guideline-5-6-rejection-why-ai-built-apps-get-flagged "Despia — Guideline 5.6 rejection: why AI-built apps get flagged"

Notas de pesquisa com o texto extraído de cada fonte: `tools/notas-analise-appstore.md`.
