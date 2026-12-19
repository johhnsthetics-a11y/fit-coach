# Integracao build 1.0 (60)

Branch: release/ios60-review-compliance-20261207
Base local: f6a2194 (build 58). Pacote: ref-1 (1).zip.
Numeracao 60 preservada. Main, banco, politicas e credenciais nao alterados.

Integradas a remocao de demonstracao, backend sem desligamento dinamico,
guia atualizado e exclusao das comissoes do iOS. Preservadas as correcoes
visuais BRL (49,90 / 239,90 / 359,00), compra verificada e vinculo de conta.
Manifesto de privacidade e permissoes de camera/galeria preservados.
Corrigido o harness recebido, que ainda esperava a demonstracao removida.
Notas Apple corrigidas: acesso de cortesia nao e assinatura paga.

Validacao local em 2026-12-07:
- typecheck leve e lint passaram.
- Testes principais: 556; assinatura: 140; conformidade: 8; privacidade: 5;
  seguranca/sessao: 20. Todos passaram.
- build:ios passou (aviso preexistente de tamanho de chunk).
- Navegador com StoreKit simulado: 6 combinacoes (320/390/820, claro/escuro),
  precos BRL, ofertas, cancelamento, mudanca de preco e recuperacao sem recompra.
- dist-ios: zero ocorrencias de pagamento.coachfitpro, cartpanda, lastlink,
  preview=vendas, Admin Master, admin-master, admin-affiliate-finance,
  salesPreview, partnerAccess, Explorar demonstra, Somente parceiros,
  demoMode e startDemoMode nos assets JavaScript.

Proximo passo no workflow iOS: esta branch, version=1.0, build_number=60,
operation=verify. Somente depois de verde, operation=testflight. Conferir
que o numero 60 ainda esta livre. Nenhum workflow/upload foi disparado aqui.
Archive macOS e testes fisicos continuam pendentes; testes locais nao
garantem aprovacao nem identificam a causa especifica da rejeicao 5.6.
Credenciais de cortesia e de compra sandbox devem ser declaradas separadamente
no App Store Connect. Nunca fabricar uma compra alterando datas no banco.
