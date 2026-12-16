# Álbum — módulo do Portal Lumen

O Álbum é uma funcionalidade interna do Portal Lumen, não uma aplicação Apps Script independente. Seu código-fonte permanece nesta pasta e é sincronizado para o mesmo projeto Apps Script do Portal, preservando os nomes-base dos arquivos.

## Arquitetura de dados acordada

A fonte de verdade é a planilha privada do Portal:

### Aba `Figurinhas`

Um registro por modelo, com ID permanente. Guarda os textos fixos, a dimensão, as configurações de composição necessárias ao renderizador compartilhado, o ID da pasta do Drive e o nome do arquivo da ilustração-base.

Colunas atuais:
- ID, Nome, Número;
- Pasta do Drive ID, Imagem, Moldura GitHub;
- Título, Explicação, Breve descrição, Canto esquerdo, Canto direito;
- Dimensão (cm), Cor de fundo, Ajuste automático, Layout JSON;
- Estado, Atualizado por, Atualizado em.

A moldura é referenciada pelo GitHub; não é copiada para o Drive.

### Aba `Conquistas`

Um registro por combinação de usuário e figurinha:
- ID do usuário;
- ID da figurinha;
- Nome;
- Data;
- Conquistada em;
- Estado.

O ID do usuário é o identificador já criado na aba **Usuários** do Portal. A chave lógica é `ID do usuário + ID da figurinha`. Atualizar um modelo nunca altera esta aba.

## Armazenamento

- **Google Sheets:** fonte de verdade dos modelos e conquistas.
- **Google Drive:** uma imagem-base por modelo, localizada por ID da pasta e nome do arquivo registrados na aba Figurinhas.
- **GitHub/BMM:** molduras, fontes e demais recursos compartilhados.
- **M9:** editor e publicador dos modelos.
- **Álbum:** consulta os modelos e as conquistas do usuário autenticado.

## Renderização

M9 e Álbum devem utilizar o mesmo núcleo de renderização, sem uma segunda implementação visual. O Álbum fornece ao renderizador os textos fixos do modelo, a ilustração do Drive e, quando houver conquista, o nome e a data da aba Conquistas.

As posições, dimensões, inclinações e estilos não são cadastrados numa configuração independente do Álbum. Quando o modelo tiver caixas ajustáveis no M9, a configuração necessária deve acompanhar o próprio modelo publicado e ser interpretada pelo núcleo compartilhado.

A extração do núcleo de renderização e sua ligação à interface do Álbum ainda são etapas pendentes. Até que isso esteja concluído, a interface antiga baseada em PNG não deve ser considerada a implementação definitiva.

## Publicação e backup

O M9 conservará a exportação ZIP completa de backup do projeto.

A publicação no Álbum será um ZIP separado e leve, contendo somente os dados necessários para cadastrar/atualizar modelos: identificador permanente, textos fixos, referências do Drive/GitHub, dimensão e configurações do modelo necessárias ao renderizador. Não deve incluir PNG personalizado por criança, nem dados da aba Conquistas.

A publicação atualiza modelos por ID e jamais apaga ou sobrescreve conquistas existentes.

## Autenticação e autorização

- O Álbum reutiliza a sessão do Portal Lumen; não há login separado.
- A operação protegida continua sendo `ALBUM_ACESSAR`.
- Cada operação de leitura exige sessão válida e permissão.
- Publicação de modelos e atribuição administrativa de conquistas são restritas à administração.

## Estado da implementação

Preparação já registrada no repositório:
1. A configuração do Portal cria as abas `Figurinhas` e `Conquistas`.
2. A sessão validada do Portal disponibiliza o ID permanente do usuário.
3. `AlbumData.gs` contém a camada de leitura/escrita de modelos e conquistas, validação das imagens no Drive e preservação das conquistas durante atualizações.
4. O M9 gera o ZIP leve `BMM-album-publication`, com textos fixos, referências do Drive/GitHub e configuração do modelo.
5. A interface administrativa do Álbum já lê esse ZIP e chama a camada de publicação de modelos.

Etapas concluídas no código:
1. A configuração do Portal cria as abas `Figurinhas` e `Conquistas`, e a sessão fornece o ID permanente do usuário.
2. `AlbumData.gs` consulta modelos e conquistas, valida a ilustração no Drive e preserva conquistas durante atualizações.
3. O M9 exporta o ZIP leve `BMM-album-publication`; a interface administrativa importa esse pacote e atualiza a aba `Figurinhas`.
4. O núcleo `BMM/M9Renderer.js` foi extraído. O M9 utiliza suas funções compartilhadas de geometria, ajuste automático de fonte e perfil de moldura.
5. O Álbum carrega o mesmo núcleo (sincronizado como `M9Renderer.html` no Apps Script), consulta o modelo e a personalização e monta a figurinha no navegador.
6. A interface do Álbum deixou de chamar o endpoint antigo de PNG individual para sua visualização principal.

Ainda pendente:
1. Testar equivalência visual no navegador entre M9 e Álbum, incluindo moldura comum, moldura rara, caixas diagonais, textos longos e diferentes dimensões.
2. Testar com Drive e Apps Script reais: permissões, leitura de imagens, publicação e atualização de modelos.
3. Criar uma interface administrativa para atribuir/editar conquistas; por enquanto, a função de backend existe e a aba pode ser administrada diretamente.
4. Avaliar desempenho e cache das imagens-base para evitar transferir a mesma imagem repetidamente.

## Migração

A antiga aba `Álbum`, caso já exista numa planilha configurada anteriormente, não é apagada automaticamente. Ela é legado da implementação anterior e não é fonte de verdade da nova arquitetura. Os arquivos e funções antigas permanecem temporariamente no repositório para evitar interromper a interface antes de sua substituição completa.
