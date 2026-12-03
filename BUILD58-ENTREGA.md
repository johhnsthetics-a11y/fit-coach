# Coach Fit Pro 1.0 (58)

Branch: release/ios58-brl-plan-cycles-20261203
Base: build 57, commit 1a976d88c74d102edc3350f50a93473e09de6f13.

## Alteracoes

- Os cartoes de escolha de ciclo mostram o catalogo brasileiro: mensal
  R$ 49,90, semestral R$ 239,90 e anual R$ 359,00, identificados como
  "Preco de referencia no Brasil". Isso tambem vale para a demo publica.
- Quando a App Store informa outra moeda ou valor, o cartao mostra a cotacao
  Apple separadamente e o resumo mantem o preco efetivo retornado por StoreKit.
  Nao ha conversao cambial ficticia nem alteracao do valor cobrado pela Apple.
- Sem produto Apple disponivel, a compra permanece bloqueada. Na demo,
  compra/restauracao continuam bloqueadas e nao ha verificacao de conta real.
- Ajustes de encaixe do titulo Semestral e do preco no resumo em telas de 320 px.
- Numeracao 58 no app, extensao, workflow e marcadores publicos/cache.

## Validacao local em 2026-12-03

- pnpm typecheck: passou (verificacao leve, nao compilacao TypeScript completa).
- pnpm lint: passou.
- pnpm test: 555 testes passaram.
- pnpm test:subscription: 139 testes passaram.
- pnpm test:ios-privacy: 5 testes passaram.
- pnpm test:review-compliance: 8 testes passaram.
- pnpm test:security-session: 20 testes passaram; nenhuma migracao foi aplicada.
- pnpm build:ios: passou, com aviso preexistente de tamanho de chunk.
- Navegador com bridge Apple simulada: seis combinacoes (320, 390, 820 px;
  claro/escuro), preco BRL nos ciclos, cotacao USD no resumo, demo,
  indisponibilidade, cancelamento, compra pendente e recuperacao sem recompra.
- Busca integral de dist-ios: zero ocorrencias de pagamento.coachfitpro,
  cartpanda, lastlink, preview=vendas e Admin Master.

## Limites e proximo passo

Nao houve envio ao TestFlight, mudanca no main, deploy ou alteracao de banco.
Executar verify no macOS antes de testflight, com version=1.0 e build_number=58.
Testes de navegador nao comprovam compras reais nem ausencia total de bugs.
Camera, galeria, compra, cancelamento, restauracao e troca de conta no aparelho
continuam dependendo de teste fisico antes da revisao final da App Store.
Os avisos dos manifestos Capacitor/Cordova e a conciliacao de privacidade no
App Store Connect continuam pendentes; esta alteracao nao os resolve.

## Nota sobre precos para App Review

The cycle selector displays explicitly labeled Brazilian catalog reference
prices. When the App Store price differs, the Apple quote is also displayed
on the card. The purchase summary and native purchase flow retain the actual
StoreKit price and currency. Reference amounts never modify the Apple charge
or grant access. Demo purchase and restore actions remain disabled.
