# Entrega build 1.0 (61) — Coach Fit Pro

Data: 2026-12-15
Base: código da build 60 (`build60\`, branch `release/ios60-review-compliance-20261207`)
Branch sugerida: `release/ios61-review-compliance-20261215`

## Objetivo

A build 60 tirou a demonstração e a área de parceiros do app, mas o bundle iOS ainda carregava textos de liberação gratuita, o preço "R$ 9,90" do site e chamadas de afiliados e checkout externo. A build 61 remove tudo isso do bundle iOS por gate de compilação (`__WEB_ADMIN__`), mostra "Acesso ativo" para a conta de revisão, acrescenta links de Privacidade, Termos e Suporte no login e corrige o privacy manifest e o Info.plist. Não é possível garantir aprovação: a decisão é da Apple.

## O que mudou

Resumo técnico completo em `BUILD61-ALTERACOES.md`. A funcionalidade do app é a mesma da build 60. A conta de revisão continua sendo cortesia administrativa (`apple_review` no banco); o app iOS só deixou de chamá-la de "acesso concedido" ou "isento". O mecanismo de acesso gratuito e o programa de afiliados continuam no banco e na versão web.

## Como criar a branch e enviar

```
git checkout main            # ou a base atual do repositório (build 60 já mesclada)
git pull
git checkout -b release/ios61-review-compliance-20261215
# copiar o conteúdo deste pacote sobre o repositório (sem node_modules)
pnpm install --frozen-lockfile
pnpm typecheck && pnpm lint && pnpm test
pnpm test:subscription && pnpm test:review-compliance && pnpm test:ios-privacy
pnpm build:ios
git add -A
git commit -m "release: build iOS 1.0 (61) - bundle iOS sem textos de liberacao, afiliados e checkout externo"
git push -u origin release/ios61-review-compliance-20261215
```

Depois, no GitHub Actions, rodar o workflow "CoachFit iOS TestFlight" (workflow_dispatch) nessa branch:

1. `operation: verify` (primeiro; gera o archive sem assinatura e roda o gate de marcadores no bundle).
2. `operation: testflight` (só depois que o verify passar; faz o upload).
3. `version: 1.0`, `build_number: 61`.

Confirme antes que o build 61 está livre no App Store Connect.

## Validação executada nesta cópia (Windows, Node 22.14)

| Verificação | Resultado |
| --- | --- |
| `pnpm test` (suíte principal) | 555 testes, 0 falhas |
| `test:subscription` | 139 testes, 0 falhas |
| `test:review-compliance` | 15 testes, 0 falhas |
| `test:ios-privacy` | 5 testes, 0 falhas |
| `admin-build-separation` (builds reais ios e web) | 5 testes, 0 falhas |
| `typecheck` | OK |
| `lint` | 6 testes, 0 falhas |
| `build:ios` | 7 arquivos, `adminMarkers: 0` |
| `build` (web) | OK |

Varredura do `dist-ios`: zero ocorrências de "ISENTO PARA TESTES", "Acesso de teste", "Conta de validação", "concedido", "Acesso gratuito", "Liberado para validação", "Revogável", "pagamento externo", "Começar por R$ 9,90", `coachfit_current_professional_is_affiliate`, `app_admin_settings`, `claim_affiliate`, `lead_events`, `create_student_checkout_session_by_invite`, `Cartpanda`, `lastlink`. A única "R$ 9,90" restante é o preço da oferta introdutória do StoreKit no Brasil, que é legítima.

Não foi gerado archive/ipa aqui: o verify do workflow em macOS é a etapa obrigatória antes do upload.

## Pendências do dono antes de submeter

1. **Teste no TestFlight com a conta de revisão.** Entre com `revisao.apple@coachfitpro.com.br` na build 61 e confira que o dashboard abre com os dados de exemplo, o menu está completo e "Assinatura" mostra "Acesso ativo". Registro ativo no Supabase sozinho não comprova o comportamento no aparelho. Se abrir a tela de planos ou vazio, avise: é um bloqueio real e precisa ser corrigido antes do envio.
2. **App Store Connect: descrição, textos promocionais e capturas.** Remova qualquer menção a "R$ 9,90", "primeiro mês promocional", afiliados ou comissões. As capturas devem mostrar o app em uso (2.3.3). Os preços do iOS vêm do StoreKit.
3. **Notas de revisão.** Cole o texto de `NOTAS-APP-REVIEW-BUILD61-PARA-COLAR.txt` (arquivo local, tem senhas) em App Review Information. A conta `appletestedev` é a de teste de compra. Nunca comite esse arquivo; apague-o depois e troque as senhas das contas de revisão.
4. **Resolution Center.** Responda com a versão C de `RESPOSTA-RESOLUTION-CENTER.md` antes de reenviar, e depois anexe a build 61 e clique em enviar para revisão.
5. **Teste no iPhone físico** (checklist abaixo).

## Checklist de teste físico (iPhone/iPad, sem Mac)

- Login profissional com a conta de revisão: cai direto no dashboard, menu completo, sem paywall.
- "Assinatura" com a conta de revisão: título "Acesso ativo" e a frase "Seu acesso está ativo e não exige compra durante sua validade."; nenhum texto com "concedido", "isento" ou "teste".
- Área do aluno com acesso gratuito: status "ACESSO ATIVO" e fatura "Ativo", sem "ISENTO PARA TESTES".
- Tela de login: links de Privacidade, Termos e Suporte funcionam.
- Login aluno e nutricionista: treinos, dieta, check-ins e chat.
- Câmera e galeria: permitir, capturar, escolher, cancelar e negar permissão.
- Compra sandbox com `appletestedev`: painel da App Store, sucesso e acesso liberado só após verificação no servidor.
- Cancelar compra: não liberar acesso. Restaurar compras: vínculo correto com a conta.
- Troca de conta: não herdar dados nem assinatura de outro usuário.
- Sem rede: estados de erro sem travar o app.

## O que não fazer

- Não reenviar a build 60 nem builds anteriores.
- Não mudar a conta de revisão de cortesia para assinatura paga falsa no banco; o texto neutro basta.
- Não citar no Resolution Center ferramentas internas, "bundle", "preview" ou o que foi retirado.
- Não prometer aprovação: a decisão é da Apple.
