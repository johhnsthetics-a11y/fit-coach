# Leia primeiro — handoff da build 61

Atualizado em 2026-12-15. Substitui o handoff da build 60.

## Situação

A build 60 foi enviada, mas o bundle iOS ainda carregava textos de liberação gratuita ("conta com acesso concedido", "ISENTO PARA TESTES", "conta de validação"), o preço "Começar por R$ 9,90" do site, a mensagem sobre pagamento externo do aluno e chamadas de afiliados, `app_admin_settings`, `lead_events` e checkout externo. O relatório `ANALISE-APP-STORE-REJEICAO.md` explica o risco; a seção de atualização no fim dele corrige duas afirmações feitas antes de medir o bundle (os RPCs de acesso grátis e o menu de Comissões já não estavam no bundle).

A build 61 fecha essas brechas. Código pronto e validado em `build61\`.

## O que foi feito no código

| Antes (bundle iOS da build 60) | Agora (build 61) |
| --- | --- |
| "Conta com acesso concedido", "concedido anteriormente", "Acesso concedido sem compra" | "Acesso ativo" e "Seu acesso está ativo e não exige compra durante sua validade." |
| "ISENTO PARA TESTES", "Acesso de teste", "Conta de validação", "Acesso gratuito..." | "ACESSO ATIVO", "Ativo", "Assinatura em dia" (textos web continuam iguais) |
| "Começar por R$ 9,90" no login | "Criar conta" no iOS |
| Mensagem "o pagamento externo não é disponibilizado" | "Fale com seu profissional para ativar este acesso." |
| Chamadas de afiliados, `app_admin_settings`, `lead_events`, checkout externo | Removidas do bundle por `__WEB_ADMIN__` |
| Login sem Termos/Privacidade | Links de Privacidade, Termos e Suporte no login |
| Privacy manifest sem APIs declaradas; `armv7` no Info.plist | UserDefaults e FileTimestamp declarados; `armv7` removido |

A conta de revisão continua cortesia administrativa (`apple_review` no banco). Nada foi mudado para parecer assinatura paga.

## Validação

555 testes da suíte principal, 139 de assinatura, 15 de conformidade de revisão, 5 de privacidade, 5 de separação de builds (ios e web reais), `typecheck` e `lint` sem erro. O build iOS gerou 7 arquivos com `adminMarkers: 0` e o `dist-ios` não tem nenhuma das strings proibidas.

## O que falta para enviar

1. Criar a branch `release/ios61-review-compliance-20261215` e aplicar o pacote (`ENTREGA-BUILD61.md`).
2. Testar a build no TestFlight com `revisao.apple@coachfitpro.com.br` (dashboard com dados de exemplo, menu completo, "Assinatura" = "Acesso ativo").
3. Conferir descrição, textos promocionais e capturas no App Store Connect (sem R$ 9,90, afiliados ou comissões; capturas com o app em uso).
4. Rodar o workflow "CoachFit iOS TestFlight" com `verify` e depois `testflight`, versão 1.0, build 61.
5. Responder no Resolution Center com a versão C, colar as notas de `NOTAS-APP-REVIEW-BUILD61-PARA-COLAR.txt` (local, com senhas) e reenviar.
6. Apagar o arquivo local de notas e trocar as senhas das contas de revisão.

## Cuidados

- Não reenviar builds antigas nem reintroduzir textos de liberação no iOS "só escondidos".
- O arquivo `NOTAS-APP-REVIEW-BUILD61-PARA-COLAR.txt` tem senhas e não pode ir para o repositório nem para o ZIP.
- Não prometer aprovação: a decisão é da Apple.
