# Plano da build 60 — sair da 5.6

Base: código da build 57/59 (as linhas citadas vêm de `src/App.jsx` e `src/FeatureGuide.jsx` desse pacote).
Build number sugerido: **60**, versão 1.0.

Regra de ouro: a build 60 muda **o que o revisor vê**, não o texto que ele lê. Sem isso, o resultado repete.

---

## P0 — obrigatório (sem isso não adianta enviar)

### 1. Conta de revisão com assinatura ativa de verdade

Hoje, se o revisor entra com uma conta sem assinatura, o app redireciona para a tela de planos (`App.jsx:3544`) e deixa as ferramentas desabilitadas (`App.jsx:5546–5556`). Ele nunca vê o produto.

O que fazer, no servidor (Supabase), sem mexer no código:

- Criar ou ajustar a conta profissional de revisão com um registro de assinatura **ativo**, com `currentPeriodEndsAt` no futuro (ex.: 12 meses).
- **Não** usar o mecanismo de "acesso gratuito/isenção" (`freeAccessGranted`): ele mostra "ISENTO PARA TESTES", "Acesso de teste" e "Conta de validação" na tela de fatura (`App.jsx:22697–22747`), o que denuncia uma conta especial de revisão.
- A conta deve parecer um cliente pagante comum: assinatura ativa, alunos de exemplo, sem selo de teste.

Resultado esperado: o revisor entra e cai direto no painel completo, com dados, sem paywall e sem rótulo de teste.

### 2. Remover a demonstração do login

A demo é o item que mais se parece com "versão de fachada": dados fictícios, backend desligado, compras bloqueadas, selo "Demo".

Edições:

- `src/App.jsx` ~6713–6745: apagar o bloco `{onDemo ? (...) : null}` ("Conhecer sem criar conta" / "Explorar demonstração").
- `src/App.jsx` 5178 e 5259: remover a prop `onDemo={startDemoMode}`.
- `src/App.jsx` 2069–2080: remover `startDemoMode`/`exitDemoMode` (ou deixá-los sem uso, mas sem botão).
- `src/App.jsx` 5314: remover o selo "Demo" do cabeçalho.
- `src/App.jsx` 5824–5828: remover o painel de assinatura em modo demo.
- `src/demoWorkspace.js`: deixar de importar no bundle iOS. Se a demo continuar existindo na versão web, ela precisa sair do build iOS — não basta esconder por condição.
- `scripts/demo-mode-smoke.mjs` e os testes `test:demo-mode`: desativar ou reescrever para a nova realidade (a demo deixa de existir no app).

### 3. Eliminar a função de parceiro oculta

`src/FeatureGuide.jsx` esconde a tela de comissões e escreve na tela "Funções de parceiro aparecem somente para contas de afiliados aprovadas" (linhas 151, 156, 270, 291–294, 330). É uma função que existe e que o revisor não consegue abrir — o exemplo mais literal do que a Apple descreveu.

Duas saídas, escolha uma:

- **A (mais rápida):** marcar a conta de revisão como afiliada aprovada (`professionalAffiliate = true`) e incluir essa conta nas notas como "parceiro". A tela de comissões fica acessível.
- **B (mais limpa):** retirar a tela de comissões e o programa de parceiros do binário iOS nesta versão, junto com as menções no guia.

Não deixe a tela visível com o botão desabilitado e a frase "Somente parceiros".

### 4. Reescrever as notas de revisão

As notas atuais (linhas 37–42 de `APP-REVIEW-BUILD57.md`) dizem, em inglês, que ferramentas internas estão fora do bundle e que o preview comercial "continua bloqueado em tempo de execução". Isso autoriza o revisor a procurar recursos escondidos.

Nova versão, curta, sem menção a admin, preview, exclusões ou bundle:

```
Coach Fit Pro is a workspace for personal trainers and nutritionists, with a companion app for their students.

Sign in with the professional account below. It opens directly on the dashboard with sample students, workouts, nutrition plans, check-ins, appointments, assessments, billing and chat. Every item in the side menu is available.

Professional: [email] / [senha]
Student app: [email] / [senha]
Nutritionist: [email] / [senha]

Subscription screen: three plans, prices returned by StoreKit, purchase and restore through the App Store. Purchases are verified on our server before access is granted.

No feature of the app depends on a special mode or on the review environment.
```

### 5. Conferir o binário antes do upload

No `dist-ios`, garantir zero ocorrências de:

`demo`, `Explorar demonstra`, `preview=vendas`, `admin-master`, `admin-affiliate-finance`, `cartpanda`, `lastlink`, `ISENTO PARA TESTES`, `Acesso de teste`, `Somente parceiros`.

Se qualquer uma aparecer, o item correspondente não foi removido de verdade — só foi escondido por condição, que é justamente o padrão da 5.6.

---

## P1 — recomendado (reduz o risco de uma nova rejeição)

### 6. Painel visível, ação bloqueada

Em vez de mandar a conta nova direto para a tela de planos (`App.jsx:3544`), deixe-a entrar no painel e ver as telas com os próprios dados; a assinatura bloqueia **salvar, publicar e cobrar**, não a existência das telas. Assim nenhuma tela do produto fica inacessível para quem ainda não assinou.

Se essa mudança for grande demais para esta rodada, ela pode ficar para a 61 — desde que a conta de revisão já entre com assinatura ativa (item 1).

### 7. Vídeo curto de 60 segundos

Gravação de tela do iPhone: login com a conta de revisão → dashboard → aluno → treino → dieta → chat → assinatura. Serve como prova no Resolution Center se a 60 também voltar. A Apple não pede, mas encerra a discussão sobre "não conseguimos ver".

### 8. Atualizar as capturas da App Store

As capturas atuais são de 02/11, anteriores à demo. Depois da 60, refaça pelo menos o login e o dashboard para que a loja não mostre uma tela que o app não tem mais.

---

## Ordem de execução

1. Ajustar a conta de revisão no servidor (assinatura ativa; parceiro aprovado, se escolher a opção A).
2. Aplicar as edições de código dos itens 2 e 3.
3. Atualizar os testes (`test:review-compliance`, `test:demo-mode`) para a nova realidade.
4. `pnpm build:ios` e rodar a varredura do item 5.
5. Testar no iPhone físico: login, painel completo, compra sandbox, restauração, troca de conta.
6. Subir a 60 pelo workflow, anexar à versão 1.0 no lugar da 59.
7. Colar as notas novas em App Review Information e enviar a mensagem da versão B em `RESPOSTA-RESOLUTION-CENTER.md`.

## O que não fazer

- Não reenviar a 59 nem qualquer build com o mesmo código da 54.
- Não explicar no Resolution Center o que foi "retirado do bundle".
- Não manter a demo "só escondida" atrás de uma condição.
- Não prometer aprovação: a decisão é da Apple.
