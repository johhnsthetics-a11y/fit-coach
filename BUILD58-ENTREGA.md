# Coach Fit Pro 1.0 (58)

Branch: release/ios58-brl-plan-cycles-20261203
Base: build 57, commit 1a976d88c74d102edc3350f50a93473e09de6f13.

## Alteracoes

- Os cartoes de escolha de ciclo e o valor principal do resumo mostram o catalogo brasileiro: mensal
  R$ 49,90, semestral R$ 239,90 e anual R$ 359,00, identificados como
  "Preco de referencia no Brasil". Isso tambem vale para a demo publica.
- Correcao visual completa: valores em dolar nao aparecem nos ciclos, resumo,
  renovacao ou comparativo de planos, inclusive na demonstracao. Produtos em
  outra moeda usam a referencia brasileira na tela, sem conversao cambial.
- Ofertas e renovacoes confirmadas em BRL continuam visiveis com suas condicoes
  reais. Uma oferta em moeda estrangeira nao vira uma oferta BRL inventada.
- A tela identifica os valores de referencia e pede conferir o valor final e
  as ofertas no painel da App Store. O produto, o snapshot de preco/moeda,
  a confirmacao nativa e a verificacao de pagamento nao foram alterados.
- Sem produto Apple disponivel, a compra permanece bloqueada. Na demo,
  compra/restauracao continuam bloqueadas e nao ha verificacao de conta real.
- Ajustes de encaixe do titulo Semestral e do preco no resumo em telas de 320 px.
- Numeracao 58 no app, extensao, workflow e marcadores publicos/cache.

## Validacao local em 2026-12-03

- pnpm typecheck: passou (verificacao leve, nao compilacao TypeScript completa).
- pnpm lint: passou.
- pnpm test: 556 testes passaram.
- pnpm test:subscription: 140 testes passaram.
- pnpm test:ios-privacy: 5 testes passaram.
- pnpm test:review-compliance: 8 testes passaram.
- pnpm test:security-session: 20 testes passaram; nenhuma migracao foi aplicada.
- pnpm build:ios: passou, com aviso preexistente de tamanho de chunk.
- Navegador com bridge Apple simulada: seis combinacoes (320, 390, 820 px;
  claro/escuro), preco BRL nos ciclos e no resumo, sem valores em dolar,
  ofertas, demo, comparativo, atualizacao de preco e reconfirmacao, indisponibilidade,
  cancelamento, compra pendente e recuperacao sem recompra.
- O teste simula os valores estrangeiros do print (7.99, 49.99 e 99.99 USD),
  verifica que nao aparecem na tela e que o snapshot de compra continua intacto.
- Evidencias locais: __qa-output/brl-subscription-summary/ (logs e capturas
  identificadas como simulacao; nao sao capturas de uma compra Apple real).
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

The cycle selector and summary display explicitly labeled Brazilian catalog
reference prices. Foreign-currency StoreKit amounts are not converted to BRL
or displayed as Brazilian offers. Confirmed BRL introductory terms remain
visible. The screen asks users to confirm the final price and any offers in
the App Store purchase sheet. The native purchase flow retains the original
StoreKit product, price and currency checks. Reference amounts never modify
the Apple charge or grant access. Demo purchase and restore actions remain
disabled, with the same pricing presentation as the regular account.
