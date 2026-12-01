/**
 * ÁLBUM — aplicação web
 *
 * Este arquivo é o ponto de entrada do Google Apps Script.
 * A autenticação e as operações de dados serão implementadas
 * em etapas posteriores, sempre com validação no servidor.
 */

function doGet() {
  return HtmlService
    .createTemplateFromFile('Index')
    .evaluate()
    .setTitle('Álbum')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Inclui arquivos HTML parciais no template.
 * Exemplo: <?!= include('Styles'); ?>
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Verificação simples de disponibilidade para diagnóstico.
 * Não retorna dados de usuários nem informações privadas.
 */
function getAppStatus() {
  return {
    ok: true,
    app: 'Album',
    message: 'Aplicação inicial carregada.'
  };
}
