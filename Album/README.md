# Álbum — módulo do Portal Lumen

O Álbum é uma funcionalidade interna do Portal Lumen. **Não é uma aplicação Apps Script independente.** No GitHub, seu código-fonte fica organizado nesta pasta `Album/`, separado dos arquivos gerais do Portal. Na sincronização para o Apps Script, os arquivos HTML e GS do módulo são criados no mesmo projeto do Portal, com seus nomes-base.

## Autenticação e autorização

- O participante entra uma única vez no Portal Lumen.
- O Álbum reutiliza a sessão já validada pelo Portal; não solicita outro login, senha ou código.
- A operação de acesso é `ALBUM_ACESSAR`, registrada na aba **Permissões** da planilha privada do Portal.
- Sem autorização, o Álbum recusa o acesso.
- O servidor verifica a sessão e a autorização em cada operação protegida.
- O administrador principal do Portal possui acesso administrativo permanente.
- Somente a administração pode publicar ou atualizar figurinhas no catálogo.

## Criação e publicação pelo M9

O **M9 é a ferramenta oficial de criação**. A figurinha é editada e salva em um deck no M9. Depois, o administrador seleciona o deck e a carta e utiliza o botão **Exportar figurinha para o Álbum (ZIP)**.

O pacote individual contém:
- `figurinha.png`: captura final produzida pelo próprio M9, em 600 DPI;
- `projeto.json`: projeto editável no formato `BMM-card-layout`, com campos, dimensões e posições;
- `recursos/ilustracao.*`: ilustração original;
- `recursos/moldura.*`: moldura original, quando existente;
- `indice.json`: catálogo do pacote.

No Portal, o administrador importa esse ZIP. O navegador lê o pacote e envia os arquivos ao Apps Script. O servidor valida o formato, guarda os arquivos no Google Drive privado e registra os metadados na aba **Álbum** da planilha.

A publicação não exige compartilhar a sessão do Portal com o M9 nem expor credenciais. O envio é iniciado dentro do Portal autenticado e a operação de gravação é restrita à administração.

## Fidelidade visual e armazenamento

O PNG final exportado pelo M9 é a **imagem canônica** apresentada no Álbum. O Álbum não redesenha textos, fontes, molduras ou ilustrações; mostra exatamente os pixels produzidos pelo M9. A impressão e o download utilizam esse mesmo PNG.

O projeto JSON e as imagens-fonte também são preservados no Drive, organizados por identificador e versão. Isso mantém a possibilidade de recuperar o projeto no M9, corrigir a figurinha e publicar uma nova versão. A planilha aponta para os arquivos correspondentes no Drive.

- **Google Apps Script:** autenticação, autorização, importação e regras do Álbum.
- **Google Sheets:** catálogo, metadados e, em etapa posterior, conquistas individuais.
- **Google Drive:** PNG final, projeto JSON, ilustração e moldura originais.
- **M9:** criação, edição e geração do pacote de publicação.
- **Navegador:** leitura do ZIP, visualização, download e impressão do PNG canônico.
- **GitHub:** versionamento do código-fonte.

O sistema mantém uma cópia de cada recurso por versão publicada, não uma imagem personalizada por participante.

## Privacidade e acesso

- Cada participante precisa ter permissão `ALBUM_ACESSAR`.
- O catálogo e as imagens são fornecidos por funções do servidor que verificam a sessão.
- Os arquivos no Drive permanecem privados; o navegador recebe a imagem somente após a autorização.
- A publicação e atualização do catálogo são exclusivas da administração.
- As futuras conquistas individuais e estatísticas pseudônimas serão implementadas em etapa própria.

## Estado desta etapa

Implementado no código:
1. Botão no M9 para exportar uma única figurinha no formato de pacote.
2. Alinhamento dos metadados de resolução com a captura atual de 600 DPI.
3. Importação do pacote no módulo Álbum, restrita ao administrador.
4. Armazenamento versionado no Drive e registro no catálogo da planilha.
5. Catálogo visual, abertura da imagem original, download do PNG e impressão/salvamento em PDF.

Ainda precisa de teste no ambiente real do Apps Script: sincronizar os arquivos, executar `albumPrepararArmazenamento_()` no editor para criar a aba e a pasta do Drive e autorizar o serviço, publicar uma nova versão do Portal, exportar uma figurinha de teste no M9 e importá-la pelo Portal. A implementação foi verificada sintaticamente, mas não foi executada em uma implantação real.

## Próximas etapas

- Testar uma publicação real e conferir dimensões, resolução e fidelidade impressa.
- Implementar a atribuição de conquistas a cada participante.
- Exibir as figurinhas não conquistadas em estado desbotado.
- Implementar estatísticas coletivas com identificadores pseudônimos.
