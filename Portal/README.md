# Portal da Comunidade

Aplicativo da comunidade paroquial executado no Google Apps Script, com interface HTML própria e cadastro administrativo em uma planilha Google privada.

## Arquivos do projeto

- `Code.gs`: backend, preparação da planilha, confirmação de e-mail, login por código e sessões.
- `Index.html`: tela de entrada, cadastro e área autenticada inicial.
- `Styles.html`: estilos responsivos.
- `Client.html`: comunicação da interface com o Apps Script.

## Configuração inicial

1. Crie um projeto independente no Google Apps Script.
2. Copie os quatro arquivos para o projeto com os mesmos nomes.
3. No editor, execute a função privada `configurarPortal_` sem argumentos. Ela utiliza o endereço da conta Google que está executando a configuração como administrador.
4. Autorize o acesso à planilha e o envio de e-mails solicitado pelo Apps Script.
5. Execute `verificarConfiguracaoPortal_` no editor para obter o link da planilha e confirmar as abas.
6. Mantenha a planilha privada; não compartilhe com os usuários do portal.
7. Faça testes com uma conta de teste antes de publicar.

## Implantação

A implantação será uma aplicação web executada como proprietário do script, com acesso público à página de entrada. A página pública não significa que os serviços estejam abertos: as funções protegidas devem exigir uma sessão válida e verificar a autorização no servidor.

Não publique a aplicação para a comunidade até realizar testes de cadastro, envio e confirmação de código, login, encerramento de sessão e expiração/suspensão de usuários.

## Fluxo já implementado

- Solicitação de cadastro com nome, e-mail e telefone opcional.
- Código de confirmação de e-mail com validade de 10 minutos e uso único.
- Solicitação registrada como **Pendente** após confirmação.
- Login por código de e-mail para cadastro **Ativo**.
- Sessão de 7 dias com token aleatório; somente o hash é guardado na planilha.
- Verificação de estado e data de expiração do usuário ao validar a sessão.
- Limites de tentativas, intervalo entre envios e teto diário por endereço e global.

## Administração

A aprovação ainda é feita diretamente na aba **Usuários** da planilha: alterar o estado do usuário para `Ativo` após análise. Para suspender ou expirar, altere o estado para `Suspenso` ou `Expirado`, ou preencha a data de expiração. A próxima validação de sessão bloqueará o acesso.

A interface administrativa e a matriz granular de permissões serão implementadas em etapa posterior.

## Observações de segurança

- O código de confirmação não é armazenado em texto puro; a planilha guarda somente seu hash.
- Tokens de sessão também são armazenados somente como hash.
- A planilha e os Script Properties devem permanecer sob controle administrativo.
- Apps Script possui cotas de envio e execução. O limite global de códigos configurado atualmente é 80 por período de 24 horas; ajuste com prudência após observar o uso.
- Para uma implantação pública real, revisar também proteção contra abuso, recuperação de acesso, política de privacidade e controles administrativos.
