# Álbum

Aplicação independente dentro do repositório Lumen. Os arquivos existentes na raiz do Lumen não são alterados.

## Arquitetura prevista

- **Google Apps Script:** aplicação web, autenticação e regras de autorização.
- **Google Sheets:** catálogo, participantes, convites e conquistas.
- **Google Drive:** artes-base das figurinhas.
- **Navegador:** composição das figurinhas personalizadas e estados não conquistados, seguindo o princípio visual do M9.
- **GitHub:** versionamento do código-fonte.

## Princípio de armazenamento das figurinhas

Cada figurinha terá uma arte-base armazenada uma única vez. Nome, número e data da conquista serão dados, não arquivos de imagem. O navegador combinará a arte-base com os dados da conquista sempre que o álbum for aberto. Não serão criadas cópias PNG permanentes para cada participante.

Os espaços não conquistados usarão a mesma arte-base com tratamento visual desbotado, sem dados pessoais de conquista. A seleção continuará permitindo consultar estatísticas coletivas.

## Estrutura

- `Code.gs`: entrada da aplicação e funções do servidor.
- `Index.html`: interface web.
- `Styles.html`: estilos.
- `Scripts.html`: lógica executada no navegador.
- `appsscript.json`: manifesto do projeto Apps Script.

## Estado atual

Esta é a estrutura inicial. A autenticação, a criação das planilhas, a integração com o Drive e o renderizador fiel ao M9 ainda precisam ser implementados e testados antes de uso real.

## Segurança

- Não armazenar senhas em texto simples.
- Validar sessão e permissão no servidor em toda operação protegida.
- Não expor diretamente arquivos privados do Drive.
- Não publicar dados pessoais nas estatísticas coletivas; usar códigos públicos como U1, U2, U3.
