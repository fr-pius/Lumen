# Álbum — módulo do Portal Lumen

O Álbum é uma funcionalidade interna do Portal Lumen. **Não é uma aplicação Apps Script independente.** No GitHub, seu código-fonte fica organizado nesta pasta `Album/`, separado dos arquivos gerais do Portal.

Arquivos do módulo:
- `Album/Album.gs`
- `Album/AlbumView.html`
- `Album/AlbumStyles.html`
- `Album/AlbumClient.html`

No projeto Google Apps Script, esses arquivos serão sincronizados para o mesmo projeto do Portal. O editor do Apps Script não oferece pastas internas; a separação em pastas é mantida no repositório GitHub.

## Autenticação e autorização

- O participante entra uma única vez no Portal Lumen.
- O Álbum reutiliza a sessão já validada pelo Portal; não solicita outro login, senha ou código.
- A operação de acesso é `ALBUM_ACESSAR`, registrada na aba **Permissões** da planilha privada do Portal.
- Sem autorização, o Álbum recusa o acesso.
- O servidor verifica a sessão e a autorização em cada operação protegida.
- O administrador principal do Portal possui acesso administrativo permanente e pode conceder ou revogar o acesso dos demais participantes.

## Arquitetura e armazenamento

- **Google Apps Script:** aplicação web, autenticação, autorização e regras do Álbum.
- **Google Sheets:** participantes, permissões, catálogo e conquistas.
- **Google Drive:** artes-base das figurinhas.
- **Navegador:** composição das figurinhas personalizadas e estados não conquistados, seguindo o método visual do M9.
- **GitHub:** versionamento do código-fonte, separado na pasta `Album/`.

Cada figurinha terá uma arte-base armazenada uma única vez. Nome, número e data da conquista serão dados, não arquivos de imagem. O navegador combinará a arte-base com os dados da conquista sempre que o álbum for aberto. Não serão criadas cópias PNG permanentes para cada participante.

Os espaços não conquistados usarão a mesma arte-base com tratamento visual desbotado, sem dados pessoais de conquista. A seleção continuará permitindo consultar estatísticas coletivas.

## Privacidade

- Cada participante verá somente seu próprio álbum.
- Estatísticas coletivas serão compartilhadas sem revelar nomes reais.
- Identificadores públicos pseudônimos como U1, U2 e U3 serão usados nas estatísticas.
- Os arquivos privados do Drive não serão expostos diretamente.
- O acesso a dados e imagens será validado no servidor.

## Estado atual

A integração inicial com a sessão do Portal e a permissão `ALBUM_ACESSAR` está preparada. A interface de coleção é provisória. Ainda faltam catálogo, conquistas, estatísticas, armazenamento das artes-base no Drive e renderizador fiel ao M9.

## Referência de renderização: M9

O arquivo de referência é [M9.html no BMM](https://github.com/fr-pius/BMM/blob/main/M9.html). A leitura inicial confirmou que o formato salvo pelo M9 é `BMM-card-layout`, versão 3, com os campos principais:

- `fields`: número, título, explicação, breve descrição, data de recebimento e nome;
- `artData`: ilustração central;
- `frameData` ou `framePath`: moldura;
- `artBg`: cor de preenchimento;
- `boxes`: dimensões ajustáveis das caixas.

O renderizador do Portal deve aproveitar a composição e o ajuste automático de tipografia do M9, mas usar as posições fixas atuais definidas no próprio M9. O arquivo antigo `album.html` do BMM tem coordenadas anteriores e lê decks do IndexedDB local; portanto, não deve ser copiado diretamente como solução do Portal.

Na integração, a ilustração e a moldura serão cadastradas uma única vez como arte-base no Drive. Os dados de cada conquista serão combinados com essa base no navegador, sem gerar PNGs permanentes por participante.
