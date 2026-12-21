# Textos para o Resolution Center (inglês)

Use **uma** das três versões. A versão C é a recomendada: acompanha a build 61. A versão B acompanhou a build 60. A versão A serve apenas se você quiser pedir o detalhe antes de gastar uma nova build.

Regras para as três:
- Colar sem markdown, sem negrito, sem listas com asterisco.
- Trocar tudo que está entre `[colchetes]`.
- Não repetir o texto em português.
- Não abrir outro pedido de revisão acelerada junto.

---

## Versão A — resposta à rejeição atual, sem build nova

Use se quiser forçar a Apple a apontar a tela. Tem risco de voltar o mesmo texto genérico.

```
Hello,

Thank you for the review and for pointing us to guideline 5.6. We want to correct the actual issue instead of resubmitting the same experience, so we would be grateful for one detail: which screen or flow appeared to be intentionally hidden? A screen name or a screenshot is enough for us to reproduce it exactly.

For reference, the current build can be fully navigated with the accounts registered in App Review Information:

Professional account: [email] / [senha]
Student account: [email] / [senha]
Nutritionist account: [email] / [senha]
Patient account: [email] / [senha]

Sign in as the professional account to reach the workspace with students, workouts, nutrition plans, check-ins, appointments, assessments, billing and chat. The student account opens the student app with workouts, nutrition, check-ins and chat.

We are preparing a new build that removes the optional demonstration from the login screen and gives the review account full, unrestricted access, so the reviewer sees exactly the same product a paying customer sees. We will submit it as soon as it is validated on device.

Thank you,
[Seu nome]
Coach Fit Pro
```

---

## Versão B — mensagem que acompanha a build 60 (recomendada)

Só envie depois de a build 60 estar anexada à versão 1.0 e as notas de revisão atualizadas.

```
Hello,

Thank you for the review. We have rebuilt the app so that nothing in it depends on a special mode, a special account or the review environment.

What changed in this build:

1. The demonstration option was removed from the login screen. The app now opens directly into the real product.
2. The app has a single code path. The iOS build contains the same product every customer uses, with no feature enabled or disabled at runtime for particular accounts.
3. The affiliate program is managed on our website and is not part of the iOS app.

To review, please sign in with the professional account in App Review Information: [email] / [senha]. It opens with sample students, workouts, nutrition plans, check-ins, appointments and assessments already loaded, and every menu item is available. The subscription screen shows the three plans with prices returned by StoreKit; purchases use StoreKit and access is granted after server verification. Use [email sem assinatura] / [senha] to test a new purchase, and the student account [email] / [senha] to see the student app.

If any screen still appears unavailable, please tell us which one and we will make it reachable in the next build.

Thank you,
[Seu nome]
Coach Fit Pro
```

---

## Versão C — mensagem que acompanha a build 61 (recomendada)

Só envie depois de a build 61 estar anexada à versão 1.0 e as notas de revisão atualizadas.

```
Hello,

Thank you for the review. We rebuilt the app so that the product inside the app is the same for every account, including the one we gave you.

What changed in this build:

1. The subscription screen no longer shows account-specific labels. Any account with active access now sees "Acesso ativo" (Active access), with the same layout a paying subscriber sees.
2. Billing inside the app goes through StoreKit only. Plans, prices, purchases and "Restaurar compras" all come from StoreKit, and access is granted after server verification.
3. The website checkout and the affiliate program are not part of the iOS app. The app no longer shows any promotion price, any reference to partner commissions, or any message about paying outside the app.
4. The sign-in screen now shows links to our Privacy Policy, Terms of Use and Support.
5. We updated the privacy manifest and removed an obsolete device requirement.

To review, sign in with the professional account in App Review Information: [email] / [senha]. It opens with sample students, workouts, nutrition plans, check-ins, appointments and assessments already loaded, and every menu item is available. Use [email sem assinatura] / [senha] to test a purchase, and the student account [email] / [senha] to see the student app.

If any screen still appears unavailable, please tell us which one and we will make it reachable in the next build.

Thank you,
[Seu nome]
Coach Fit Pro
```

---

## O que não escrever

- "The marketing preview remains blocked at runtime" — foi exatamente esse tipo de frase que colocou a Apple em busca de recursos escondidos.
- "Internal administrative tooling is excluded from the bundle" — não cite ferramentas internas. Se elas não existem no binário, não há o que explicar.
- Listas longas de testes automatizados, números de commit, nomes de branch, contagem de testes. O revisor não lê isso e o texto fica com cara de defesa.
- Qualquer variação de "não há nada escondido" sem mostrar a tela aberta.
- Na versão C, não escreva que a conta de revisão é "courtesy" ou "free" nem fale em "labels", "bundle" ou "code". As notas do App Review já explicam a cortesia administrativa, e o revisor não precisa desse detalhe na resposta. A afirmação sozinha já foi feita nas builds 54, 56 e 59 e não mudou o resultado.
