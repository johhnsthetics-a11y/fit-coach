# Coach Fit Pro — por que a 5.6 voltou na build 59

Data: 07/12/2026
Escopo: rejeição "features that appear to have been intentionally hidden during the review process" (guideline 5.6).

## 1. O fato central

As builds 54, 55, 56, 57 e 59 não são versões diferentes do produto. São o **mesmo código funcional** com numeração, textos de documentação, workflow e preço de assinatura alterados.

Isso está escrito na própria entrega da 57:

> "Nao houve reescrita do app: as alteracoes sao numeracao, testes, workflow, versao publica e documentacao de revisao. Todo o codigo funcional da base 54 foi preservado."
> — ENTREGA-BUILD57.md, seção "Objetivo"

Ou seja: a Apple reprovou a 54, depois a 56 e agora a 59 vendo **exatamente o mesmo comportamento de tela**. Trocar as notas de revisão e o número da build não muda o que o revisor encontra ao abrir o app. É por isso que o texto da rejeição voltou idêntico.

## 2. O que o revisor provavelmente viu

O app tem, hoje, cinco superfícies que se encaixam literalmente na descrição da Apple ("recursos que parecem ter sido escondidos de propósito durante a revisão"):

| # | O que existe no app | Onde está no código | Como a Apple lê |
|---|---|---|---|
| 1 | **Modo demonstração** com dados fictícios, compras, comunicação e sincronização desligadas | `src/App.jsx` linhas 2069–2080, 2279, 5314 (selo "Demo"), 6728 ("Explorar demonstração") | "O app tem uma versão de fachada, diferente do produto real" |
| 2 | **Painel profissional travado** logo após criar conta; ferramentas desabilitadas | `App.jsx` 3544 (redireciona para "assinatura" no cadastro), 5546–5556 ("Assinatura pendente"), 5532 (ações com `disabled`) | "O produto verdadeiro está atrás do pagamento" |
| 3 | **Funções de parceiro ocultas** para quem não é afiliado aprovado | `src/FeatureGuide.jsx` 151, 156, 270, 291–294, 330 ("Somente parceiros", "Funções de parceiro aparecem somente para contas de afiliados aprovadas") | "Existe uma função que só aparece para algumas contas" |
| 4 | **Comportamento diferente no iOS** (checkout web, painel administrativo, preview de vendas bloqueados por `isNativeIosApp()`) | `App.jsx` 2067, 2511, 2711, 3017, 5565, 5855–5858, 20831, 22510, 23088 | "O app se comporta de forma diferente quando rodando no iPhone" |
| 5 | **As próprias notas de revisão descrevem o que foi retirado** | `APP-REVIEW-BUILD57.md` linhas 37–42 | "O desenvolvedor confirma que existem recursos fora do bundle e um preview bloqueado em tempo de execução" |

O item 5 é o mais grave e o mais fácil de resolver. A nota entregue ao revisor diz, em inglês:

> "Internal administrative tooling is excluded from the iOS production bundle ... together with the commercial marketing preview and web checkout code/URLs. The marketing preview remains blocked at runtime; it is not claimed to be stripped."

Traduzindo: "ferramentas administrativas internas estão fora do bundle, junto com o preview comercial e o checkout web; o preview continua bloqueado em tempo de execução". Isso é a definição escrita de "recursos escondidos". Mesmo que o código esteja tecnicamente limpo, o revisor passa a procurar exatamente o que a nota diz que existe.

## 3. Por que o "modo demonstração" piorou em vez de resolver

A demo foi criada para a 48 justamente para o revisor "ver o painel". Mas ela:

- só abre depois de "Entrar" → "Explorar demonstração";
- mostra o selo "Demo" no cabeçalho;
- usa dados fictícios em `sessionStorage`;
- desliga o backend;
- desabilita compra e restauração.

Para a Apple, isso não é "acesso ao produto": é um ambiente paralelo, com dados inventados e funções desligadas. É o oposto do que a 5.6 pede. A orientação oficial da Apple para apps por assinatura é fornecer **uma conta de teste com acesso completo**, não uma simulação.

## 4. O que a rejeição NÃO está dizendo

A Apple não apontou tela, fluxo nem build específicos. Isso significa duas coisas:

1. Não há como "provar" qual dos cinco pontos acima disparou a rejeição. O mais provável é a combinação demo + paywall + função oculta de parceiro + notas que descrevem exclusões.
2. Responder apenas com texto, sem uma build nova, tende a repetir o resultado. Nas builds 54 → 56 → 59 já foram enviadas quatro páginas de explicação e o retorno foi o mesmo.

## 5. Decisão recomendada

Parar de reenviar o mesmo binário. A próxima submissão (build 60) precisa mudar o comportamento observável, não o texto:

1. **Remover a demonstração da experiência de revisão** (e do binário iOS), substituindo-a por uma conta real com acesso completo.
2. **Abrir a visualização do painel** para qualquer conta autenticada: a assinatura passa a bloquear ações (salvar, publicar, cobrar), não a existência das telas.
3. **Eliminar a função de parceiro oculta**: ou a conta de revisão já é parceira aprovada, ou a tela de comissões sai do binário.
4. **Remover o comportamento condicional de iOS** por eliminação em tempo de compilação, não por `if` em tempo de execução.
5. **Reescrever as notas**: duas frases e o passo a passo. Sem mencionar admin, preview, exclusões ou "bloqueado em tempo de execução".

Detalhamento em `PLANO-BUILD60.md`. Textos para a Apple em `RESPOSTA-RESOLUTION-CENTER.md`.

## 6. Alternativa, se a build 60 também for reprovada

Pedido de revisão ao App Review Board (formulário próprio, fora do Resolution Center), anexando prints do app inteiro aberto com a conta de teste e a lista de telas. É o único caminho que tira a decisão do mesmo revisor. Só vale a pena depois de uma build 60 com as mudanças acima — sem elas, o Board tende a concordar com o revisor.
