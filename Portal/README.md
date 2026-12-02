# Portal da Comunidade

Aplicativo reservado à comunidade paroquial, executado no Google Apps Script. O endereço principal do portal é fixo; o ingresso de novos membros ocorre exclusivamente por convite temporário emitido pela administração.

## Arquivos

- `Code.gs`: backend, planilha privada, convites, confirmação de e-mail, sessões e funções administrativas.
- `Index.html`: tela fixa de entrada e tela de cadastro aberta somente por convite válido.
- `Styles.html`: estilos responsivos.
- `Client.html`: interface, validação inicial do convite e painel administrativo.

## Configuração inicial

1. Crie um projeto independente no Google Apps Script.
2. Copie os quatro arquivos para o projeto com os mesmos nomes.
3. No editor, execute `configurarPortal_` sem argumentos usando a conta que será administradora.
4. Autorize as permissões de planilha e envio de e-mails solicitadas.
5. A função cria a planilha privada, as abas e uma conta administrativa inicial ativa.
6. Execute `verificarConfiguracaoPortal_` no editor para confirmar a configuração e obter a planilha.
7. Mantenha a planilha privada. Não compartilhe com os fiéis.
8. Faça testes antes de publicar a aplicação.

## Convites

Após implantar e entrar no portal com a conta administradora:

1. No painel **Convites da comunidade**, informe o e-mail do fiel.
2. Escolha validade de 24 horas, 3 dias ou 7 dias.
3. O portal gera um código aleatório, guarda somente seu hash e envia o link ao e-mail informado.
4. O convite é vinculado ao e-mail, expira automaticamente, pode ser revogado e só pode ser utilizado uma vez.
5. O fiel confirma o e-mail por código de 8 dígitos. O convite é consumido e a conta recebe estado `Ativo`, com acesso inicial básico.

O link contém um segredo temporário na URL. Não o publique nem o envie a grupos. O administrador deve gerar um convite por fiel. Se o link for encaminhado, o e-mail convidado continua sendo exigido.

## Acesso e permissões

- A tela de login permanece no endereço fixo do portal.
- Não há formulário público para criar contas.
- Sem convite válido, a página de cadastro não é exibida.
- O cadastro inicial libera somente a área básica.
- Serviços futuros deverão verificar a sessão e a permissão específica no servidor a cada operação.
- O administrador é definido durante a configuração e pode emitir e revogar convites.
- A aba **Usuários** mantém estado e validade das contas. Alterar para `Suspenso` ou `Expirado`, ou preencher uma data de expiração, bloqueia a sessão na validação seguinte.
- A aba **Permissões** será usada na próxima etapa para autorizações granulares por operação.

## Segurança e limites

- Segredos de convite, códigos de confirmação e tokens de sessão não são armazenados em texto puro; somente hashes são mantidos na planilha.
- Códigos de confirmação expiram em 10 minutos, são de uso único e têm limite de tentativas.
- Sessões duram 7 dias e podem ser encerradas.
- Convites expiram entre 1 e 168 horas; a interface administrativa oferece 24 horas, 3 dias e 7 dias.
- A planilha e os Script Properties devem permanecer sob controle administrativo.
- Apps Script tem cotas de envio e execução; há limites de envio por e-mail e um teto global diário de códigos.
- Antes de abrir à comunidade, testar criação, expiração, revogação e uso único de convites; vínculo ao e-mail; cadastro; login; logout; suspensão; e permissões de administrador.
