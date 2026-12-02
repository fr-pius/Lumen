# Portal da Comunidade — base inicial

Este diretório contém a primeira estrutura do portal da comunidade paroquial, destinado a ser executado como um aplicativo web do Google Apps Script.

## Arquitetura

- **Interface:** HTML/CSS/JavaScript próprio, servido pelo HTML Service.
- **Execução:** Google Apps Script, publicado como aplicativo da Web.
- **Cadastro e autorizações:** planilha Google privada, acessada somente pelo script.
- **Identidade:** cadastro solicitado pelo fiel, confirmação do e-mail e aprovação administrativa.
- **Segurança:** a URL pública não concede acesso aos serviços; cada operação deverá validar uma sessão e as permissões no servidor.

## Arquivos

- `Code.gs`: entrada do aplicativo e preparação da planilha.
- `Index.html`: interface inicial.
- `Styles.html`: estilos.
- `Client.html`: interações da interface.

## Estado atual

Esta é a estrutura inicial. A autenticação, confirmação de e-mail, aprovação administrativa e verificação de permissões ainda serão implementadas antes de qualquer implantação pública.

## Preparação inicial

1. Criar um projeto Apps Script independente.
2. Copiar os arquivos deste diretório para o projeto, mantendo os nomes.
3. No editor Apps Script, executar `configurarPortal("email-do-administrador")` uma única vez.
4. Autorizar a criação da planilha privada.
5. Não publicar para o público até que a autenticação e a autorização server-side estejam implementadas e testadas.

A função de configuração cria a planilha e as abas iniciais; ela não habilita cadastro ou login por si só.
