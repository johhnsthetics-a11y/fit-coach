# Entrega build 1.0 (60) — Coach Fit Pro

> Documento recebido, mantido como historico. A entrega integrada e os resultados
> atuais estao em INTEGRACAO-BUILD60.md. Nao executar as instrucoes abaixo para
> simular assinatura paga; as contas existentes sao de cortesia. As afirmacoes
> sobre as causas da rejeicao e igualdade entre builds nao foram comprovadas.

Data: 2026-12-07
Base recebida: código da build 57/59 (pasta `incoming-build57\CoachFitPro`)
Branch sugerida: `release/ios60-review-compliance-20261207`

## Objetivo

Sair da rejeição 5.6 ("features that appear to have been intentionally hidden during the review process") com uma build que **muda o produto**, não só o número. As builds 54, 56, 57 e 59 tinham o mesmo código funcional; por isso a resposta da Apple se repetiu.

A build 60 faz três coisas: remove o modo demonstração do app, tira a área de comissões de parceiros do binário iOS (ela continua na versão web) e reescreve as notas de revisão para descrever apenas o que o revisor vê. Não é possível garantir aprovação: a decisão é da Apple.

## O que mudou

Resumo técnico completo em `BUILD60-ALTERACOES.md`. Em uma frase: saíram a demonstração (tela de login, selo, banner, backend desligado, compras bloqueadas), o controle que desligava o Supabase em tempo de execução e o acesso às comissões dentro do app iOS; o guia de funções passou a listar 14 telas navegáveis, sem botão desabilitado e sem "Somente parceiros".

## Como criar a branch e enviar

```
git checkout main            # ou a base atual do repositório
git pull
git checkout -b release/ios60-review-compliance-20261207
# copiar o conteúdo deste pacote sobre o repositório (sem node_modules)
pnpm install --frozen-lockfile
pnpm typecheck && pnpm lint && pnpm test
pnpm test:subscription && pnpm test:review-compliance
pnpm build:ios
git add -A
git commit -m "release: build iOS 1.0 (60) - remove demo e area de parceiros do app"
git push -u origin release/ios60-review-compliance-20261207
```

Depois, no GitHub Actions, rodar o workflow "CoachFit iOS TestFlight" (workflow_dispatch) nessa branch:

1. `operation: verify` (primeiro; gera o archive sem assinatura e roda o gate de marcadores de admin no bundle).
2. `operation: testflight` (só depois que o verify passar; faz o upload).
3. `version: 1.0`, `build_number: 60`.

Confirme antes que o build 60 está livre no App Store Connect.

## Validação executada nesta cópia (Windows, Node 22.14)

| Verificação | Resultado |
| --- | --- |
| `pnpm test` (suíte principal) | 555 testes, 0 falhas |
| `test:subscription` | 139 testes, 0 falhas |
| `test:review-compliance` | 8 testes, 0 falhas |
| `test:professional-collaboration` | 26 testes, 0 falhas |
| `test:student-wellness` | 16 testes, 0 falhas |
| `test:chat-push` / `test:workout-notifications` | 8 / 3 testes, 0 falhas |
| `test:security-session` | 16 testes + 4 do teste TypeScript (executado com `--experimental-strip-types`), 0 falhas |
| `typecheck` | OK |
| `lint` (theme-smoke + canonical-app-alignment) | 6 testes, 0 falhas |
| `build:ios` | 7 arquivos, `adminMarkers: 0` |

Varredura do `dist-ios/assets/*.js`: zero ocorrências de `Explorar demonstra`, `Somente parceiros`, `partnerAccess`, `preview=vendas`, `admin-master`, `admin-affiliate-finance`, `Admin Master`, `salesPreview`, `cartpanda` e `lastlink`. Os "demo" restantes são textos como "demorou demais" e "Resumo demonstrativo" (prévia de dieta do profissional), não um modo do app. As strings "ISENTO PARA TESTES" e "Acesso de teste" continuam no código porque o mecanismo de acesso gratuito segue no produto; a conta de revisão não pode usá-lo.

Não foi gerado archive/ipa aqui: o verify do workflow em macOS é a etapa obrigatória antes do upload.

## Pendências do dono antes de submeter

1. **Conta de revisão com assinatura ativa de verdade.** No Supabase, ajuste a conta profissional usada pelo revisor para ter assinatura ativa com `currentPeriodEndsAt` no futuro (por exemplo, 12 meses). Não marque essa conta como `freeAccessGranted`: a tela de fatura mostraria "ISENTO PARA TESTES" e "Conta de validação", que é exatamente o tipo de conta especial que a Apple questiona.
2. **Não é preciso marcar a conta como parceiro.** As comissões saíram do app iOS. Se algum parceiro usa o app, ele precisa de assinatura da App Store como qualquer outro profissional.
3. **Notas de revisão.** Cole o texto de `APP-REVIEW-BUILD60.md` em App Review Information, com as credenciais reais (profissional, aluno, nutricionista e uma conta sem assinatura para testar compra). Nunca no repositório. Troque as senhas depois da aprovação.
4. **Mensagem do Resolution Center.** Use a versão B de `RESPOSTA-RESOLUTION-CENTER.md`, sem markdown e com os colchetes preenchidos.
5. **Capturas da App Store.** As atuais são de 02/11 e mostram a tela de login com a demonstração. Refaça pelo menos login e dashboard.
6. **Teste no iPhone físico** antes do upload (checklist abaixo).

## Checklist de teste físico (iPhone/iPad, sem Mac)

- Login profissional com a conta de revisão: cai direto no dashboard, menu completo, sem paywall.
- Login aluno: área do aluno com treinos, dieta, check-ins e chat.
- Câmera e galeria: permitir, capturar, escolher, cancelar e negar permissão.
- Compra sandbox: painel da App Store, sucesso e acesso liberado só após verificação no servidor.
- Cancelar compra: não liberar acesso. Restaurar compras: vínculo correto com a conta.
- Troca de conta: não herdar dados nem assinatura de outro usuário.
- Menu: confirmar que "Comissões" não aparece em nenhuma conta no app iOS e que "Assinatura" aparece sempre.
- Guia de funções: abrir cada uma das 14 telas pelo guia, sem botão desabilitado.
- Sem rede: estados de erro sem travar o app.

## Preço fora do Brasil

A App Store devolve o preço da loja da Apple ID usada no teste. Uma Apple ID dos EUA mostra dólares, mesmo que os produtos tenham preço no Brasil. Para ver R$ 49,90 / R$ 239,90 / R$ 359,00, teste com uma Apple ID brasileira e confira em App Store Connect se o preço de cada produto bate com o catálogo.

## O que não fazer

- Não reenviar 54, 56, 57 ou 59, nem qualquer build com o código antigo.
- Não reintroduzir a demonstração "só escondida" atrás de uma condição.
- Não citar no Resolution Center ferramentas internas, "bundle", "preview" ou o que foi retirado.
- Não executar SQL, migrações ou testes contra produção por estarem no pacote.
- Não prometer aprovação: a decisão é da Apple.
