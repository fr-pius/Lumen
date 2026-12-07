# Portal Lumen

Aplicativo reservado à comunidade paroquial, executado no Google Apps Script. O endereço principal do portal é fixo; o ingresso de novos membros ocorre exclusivamente por convite temporário emitido pela administração.

## Arquivos

- `Code.gs`: backend, planilha privada, convites, confirmação de e-mail, sessões, dispositivos autorizados e funções administrativas.
- `Index.html`: tela fixa de entrada e tela de cadastro aberta somente por convite válido.
- `Styles.html`: estilos responsivos.
- `Client.html`: interface, validação inicial do convite e painel administrativo.

## Configuração inicial

1. Crie um projeto independente no Google Apps Script.
2. Copie os arquivos gerais do Portal para o projeto com os mesmos nomes. Os arquivos do módulo Álbum, mantidos na pasta `Album/` do GitHub, também serão sincronizados para esse mesmo projeto.
3. No editor, execute `configurarPortal_` sem argumentos usando a conta que será administradora.
4. Autorize as permissões de planilha e envio de e-mails solicitadas.
5. A função cria a planilha privada, as abas (incluindo o catálogo do Álbum) e uma conta administrativa inicial ativa.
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

## Módulo Álbum

O Álbum é uma funcionalidade interna do Portal, não uma segunda aplicação Apps Script. Ele reutiliza a sessão já aberta pelo participante; não solicita novo login, senha ou código.

O código-fonte do módulo fica na pasta `Album/` do repositório GitHub e é sincronizado para o mesmo projeto Apps Script do Portal:
- `Album/Album.gs`: validação de sessão e autorização, além das operações administrativas de acesso.
- `Album/AlbumView.html`: interface do módulo.
- `Album/AlbumStyles.html`: estilos próprios do Álbum.
- `Album/AlbumClient.html`: navegação entre o Portal e o Álbum.

### Autorização

- A operação protegida chama-se `ALBUM_ACESSAR`.
- A aba **Permissões** usa as colunas existentes: E-mail, Operação, Permitido, Concedido por, Concedido em, Expira em e Observações.
- A ausência de autorização explícita significa acesso negado.
- A última linha registrada para o par e-mail/operação prevalece. Assim, uma revogação posterior invalida uma concessão anterior.
- O administrador principal configurado no Portal tem acesso administrativo permanente ao Álbum.
- A administração pode conceder ou revogar o acesso de participantes ativos no painel do Portal.
- A interface verifica o acesso para apresentar a funcionalidade, mas toda operação do Álbum também deve validar a sessão e a permissão no servidor por meio de `albumExigirAcesso_()`.

O módulo possui catálogo inicial e fluxo de publicação pelo M9. O PNG final exportado pelo M9 é a imagem canônica exibida e impressa no Álbum; o projeto JSON e as imagens-fonte também são arquivados no Drive. As conquistas individuais e estatísticas coletivas serão implementadas em etapas posteriores.

### Publicação de figurinhas pelo M9

No M9, salve a carta em um deck e selecione-a na lista **Meus Decks**. O botão **Exportar figurinha para o Álbum (ZIP)** gera um pacote individual com PNG final de 600 DPI, projeto JSON e recursos originais. No Portal, entre no Álbum com a conta administradora e importe esse ZIP na seção **Publicar figurinha do M9**.

O servidor valida a estrutura do pacote e grava os arquivos em uma pasta privada do Google Drive, com subpastas por identificador e versão. A aba **Álbum** da planilha mantém o catálogo e os IDs dos arquivos. A publicação não torna os arquivos públicos nem permite que participantes comuns alterem o catálogo.

O Álbum exibe e imprime o próprio PNG final produzido pelo M9, em vez de recalcular a composição. Assim, não há divergência entre dois renderizadores. O projeto JSON e os recursos originais ficam guardados para futuras edições e republicações. O fluxo foi verificado sintaticamente, mas ainda precisa ser testado após sincronização e implantação no Apps Script.

## Dispositivos autorizados (primeira versão)

- Cada conta pode ter somente um dispositivo/navegador autorizado por vez.
- A primeira autorização ocorre depois da confirmação do código enviado ao e-mail.
- O navegador mantém um identificador de instalação e uma credencial persistente separada para cada conta autorizada nele. Assim, um mesmo navegador pode alternar entre várias contas que já o autorizaram.
- Nos acessos seguintes, a credencial é apresentada ao Apps Script e validada no servidor; se estiver válida, uma nova sessão é criada sem novo código por e-mail.
- Ao confirmar o acesso em outro dispositivo, a autorização anterior daquela conta e suas sessões são revogadas.
- Sair do Portal encerra a sessão atual, mas não revoga a confiança do dispositivo.
- A aba **Dispositivos** é criada automaticamente pela função `configurarPortal_`. Cada autorização dura **6 meses a partir da confirmação do código por e-mail**; ao vencer, o próximo acesso exige nova confirmação por e-mail. O usuário ou a administração também pode revogar a autorização antes do vencimento.
- A duração da sessão permanece em `PORTAL_CONFIG.SESSION_TTL_DAYS` (atualmente 7 dias) e é independente da autorização do dispositivo, configurada em `PORTAL_CONFIG.DEVICE_TTL_MONTHS` (atualmente 6 meses). O prazo é contado em meses-calendário, preservando o dia quando possível e ajustando para o último dia do mês quando necessário.
- Esta primeira versão usa uma credencial persistente armazenada no `localStorage`. Ela é uma solução simples de conveniência, não uma prova criptográfica inviolável do dispositivo: quem obtiver acesso aos dados locais do navegador poderá copiar a credencial. A etapa futura poderá substituir essa credencial por autenticação por chave pública/privada (Web Crypto API ou WebAuthn), mantendo a interface de gerenciamento de dispositivos.
- O identificador do navegador não é endereço MAC e não permite identificar fisicamente o equipamento. Limpar os dados do navegador ou trocar de perfil/navegador poderá exigir nova confirmação por e-mail.
- As sessões anteriores à implantação desta versão não possuem vínculo com dispositivo; elas continuarão válidas até expirar ou serem encerradas. A primeira confirmação por e-mail após a atualização registrará o dispositivo e revogará sessões anteriores daquela conta. Registros antigos sem data de expiração serão tratados como autorizados por seis meses a partir da data original de autorização.
