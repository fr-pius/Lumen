# Portal Lumen

Aplicativo reservado à comunidade paroquial, executado no Google Apps Script. O endereço principal do portal é fixo; o ingresso de novos membros ocorre exclusivamente por convite temporário emitido pela administração.

## Arquivos

- `Code.gs`: backend, planilha privada, convites, confirmação de e-mail, sessões, dispositivos autorizados e funções administrativas.
- `Index.html`, `Styles.html`, `Client.html`: interface geral do Portal.
- A pasta `Album/` contém os arquivos do módulo Álbum, sincronizados para o mesmo projeto Apps Script.

## Configuração inicial

1. Crie um projeto independente no Google Apps Script.
2. Copie os arquivos gerais do Portal e os arquivos do módulo Álbum para o mesmo projeto, preservando os nomes-base.
3. No editor, execute `configurarPortal_` usando a conta que será administradora.
4. Autorize as permissões solicitadas.
5. A função cria a planilha privada, as abas gerais, além de `Figurinhas` e `Conquistas`.
6. Execute `verificarConfiguracaoPortal_` para confirmar a configuração.
7. Mantenha a planilha privada. Não a compartilhe com os participantes.
8. Faça testes antes de publicar a aplicação.

## Módulo Álbum

O Álbum reutiliza a sessão do Portal e a permissão `ALBUM_ACESSAR`. Não possui login independente.

A arquitetura de dados definitiva utiliza:
- **Figurinhas:** um registro por modelo, com textos fixos, ID permanente, referência à imagem-base do Drive, moldura do GitHub e configuração necessária ao renderizador.
- **Conquistas:** relação entre ID do usuário do Portal, ID da figurinha, nome e data.
- **Google Drive:** uma imagem-base por modelo, sem cópias personalizadas.
- **GitHub/BMM:** molduras, fontes e núcleo de renderização compartilhado.
- **M9:** edição e publicação dos modelos.
- **Álbum:** consulta dos dados e montagem personalizada usando o mesmo renderizador do M9.

O ID do usuário já existe na primeira coluna da aba Usuários e é retornado pela validação da sessão. A chave de conquista é a combinação desse ID com o ID permanente da figurinha.

A exportação ZIP completa do M9 continua como backup. A publicação usa um ZIP separado, contendo somente os dados do modelo necessários ao Álbum. Atualizar um modelo não altera a aba Conquistas.

A implementação antiga baseada em PNGs individuais e catálogo na aba `Álbum` está em transição e não representa a arquitetura definitiva. A camada de dados nova está em `Album/AlbumData.gs`; o M9 já exporta o ZIP leve de modelos e o Portal já o importa para atualizar `Figurinhas`. Ainda faltam a extração do renderizador compartilhado, a ligação da interface à consulta de `Figurinhas`/`Conquistas` e os testes no Apps Script.

## Segurança

- A planilha e o Drive permanecem privados.
- Cada leitura do Álbum verifica sessão e permissão no servidor.
- Publicação de modelos e atribuição administrativa de conquistas exigem a conta administradora.
- Não compartilhar tokens de sessão, segredos ou IDs privados em arquivos públicos.
