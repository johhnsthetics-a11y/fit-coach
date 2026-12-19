# Leia primeiro — handoff da build 60

Atualizado em 2026-12-07. Substitui o handoff da build 57.

## Situação

A build 59 foi rejeitada de novo pela guideline 5.6, com o texto de "recursos que parecem ter sido escondidos de propósito durante a revisão". O diagnóstico está em `DIAGNOSTICO-5.6-BUILD59.md`: as builds 54, 56, 57 e 59 compartilham o mesmo código funcional, então só mudar número, texto ou preço nunca resolveu.

A build 60 é a primeira com mudança de produto. Código pronto e validado em `build60\` (cópia da fonte da build 57 com as alterações aplicadas).

## O que foi feito no código

| Antes | Agora |
| --- | --- |
| Tela de login com "Explorar demonstração" | Só "Entrar" e "Criar conta" |
| Modo demo com backend desligado, compras bloqueadas e selo "Demo" | Não existe mais; `supabaseEnabled` é constante |
| Guia com 14 funções, uma bloqueada para não afiliados | Guia reescrito, 14 telas navegáveis, sem botão desabilitado |
| "Comissões" no menu do app iOS, restrita a parceiros | Fora do app iOS (menu, rota e renderização); continua na versão web |
| Notas de revisão citando ferramentas internas e o que ficou fora do binário | Notas novas em inglês, só com o que o revisor vê |

## Validação

555 testes da suíte principal, 139 de assinatura, 8 de conformidade de revisão, 26 de colaboração profissional, 16 de bem-estar, 16 + 4 de segurança de sessão, 8 de chat push, 3 de notificações de treino, `typecheck` e `lint` sem erro. O build iOS gerou 7 arquivos com `adminMarkers: 0` e nenhuma ocorrência das strings proibidas no `dist-ios`.

## O que falta para enviar

1. Criar a branch `release/ios60-review-compliance-20261207` e aplicar o pacote (passo a passo em `ENTREGA-BUILD60.md`).
2. Ajustar no Supabase a conta profissional de revisão com assinatura ativa real, sem o selo de acesso gratuito.
3. Rodar o workflow "CoachFit iOS TestFlight" com `verify` e depois `testflight`, versão 1.0, build 60.
4. Colar as notas de `APP-REVIEW-BUILD60.md` e as credenciais em App Review Information; enviar a versão B de `RESPOSTA-RESOLUTION-CENTER.md`.
5. Testar no iPhone físico e refazer as capturas da loja (login e dashboard).

## Cuidados

- Não reenviar builds antigas nem reintroduzir a demo "só escondida".
- Não prometer aprovação: a decisão é da Apple.
- A cópia original da build 57, intacta, fica em `C:\Users\ngold\Downloads\Coach fit\__review_build48_payment\__qa-output\incoming-build57\CoachFitPro` para comparação.
