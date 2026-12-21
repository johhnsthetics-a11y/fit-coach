# E-mail de primeiro acesso

Depois de gerar as credenciais, o profissional pode escolher **Enviar por e-mail** na tela de acesso. O app usa o envio de recuperação do Supabase Auth para o e-mail vinculado ao aluno ou paciente. A mensagem não inclui a senha temporária; o destinatário cria a sua senha pelo link e pode baixar o app na App Store.

## Publicação

1. Confirme no Supabase Auth que o envio de recuperação funciona para um destinatário externo de teste e que `https://app.coachfitpro.com.br/login?mode=recovery` é um redirecionamento permitido. O remetente padrão do Supabase não envia para endereços externos à equipe do projeto; mantenha o SMTP do projeto configurado para clientes.
2. Publique a função `student-credentials`, sem alterar sua autenticação, e a interface web. Confirme que `https://app.coachfitpro.com.br/assets/coach-fit-app-icon.png` abre antes de aplicar o modelo de e-mail. Não há migração de banco.
3. Em **Authentication → Email Templates → Reset Password** do projeto hospedado, aplique o assunto e o HTML de [password-recovery.html](../supabase/templates/password-recovery.html). O `config.toml` configura apenas o ambiente local. Preserve a variável `{{ .ConfirmationURL }}`. A mensagem continua atendendo à recuperação de senha normal.
4. Use uma conta de teste para confirmar a chegada do e-mail, o link da App Store, a criação de senha e a entrada no app sem uma segunda etapa de troca de senha. Valide também a recuperação comum de um treinador ou aluno já ativo.
