/**
 * Portal da Comunidade — estrutura inicial.
 * A autenticação e as operações protegidas serão acrescentadas em etapas.
 */

const PORTAL_CONFIG = {
  APP_NAME: 'Portal da Comunidade',
  DATABASE_PROPERTY: 'PORTAL_DATABASE_ID',
  ADMIN_PROPERTY: 'PORTAL_ADMIN_EMAIL'
};

function doGet() {
  return HtmlService
    .createTemplateFromFile('Index')
    .evaluate()
    .setTitle(PORTAL_CONFIG.APP_NAME)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Configuração inicial, executada manualmente pelo proprietário do script.
 * Exemplo: configurarPortal('administrador@exemplo.org')
 *
 * Cria uma planilha privada para o cadastro e as autorizações.
 */
function configurarPortal(emailAdministrador) {
  const email = normalizarEmailPortal_(emailAdministrador);
  if (!email || !email.includes('@')) {
    throw new Error('Informe um endereço de e-mail válido para o administrador.');
  }

  const properties = PropertiesService.getScriptProperties();
  const existingId = properties.getProperty(PORTAL_CONFIG.DATABASE_PROPERTY);

  if (existingId) {
    const existing = SpreadsheetApp.openById(existingId);
    properties.setProperty(PORTAL_CONFIG.ADMIN_PROPERTY, email);
    return {
      configurado: true,
      planilhaId: existing.getId(),
      planilhaUrl: existing.getUrl(),
      mensagem: 'A planilha existente foi preservada e o administrador foi atualizado.'
    };
  }

  const spreadsheet = SpreadsheetApp.create('Portal da Comunidade — Cadastro e Permissões');
  criarAbaPortal_(spreadsheet, 'Usuários', [
    'ID', 'Nome', 'E-mail', 'Telefone', 'Estado', 'Data da solicitação',
    'E-mail confirmado em', 'Aprovado em', 'Aprovado por', 'Expira em', 'Observações'
  ]);
  criarAbaPortal_(spreadsheet, 'Permissões', [
    'E-mail', 'Operação', 'Permitido', 'Concedido por', 'Concedido em', 'Expira em', 'Observações'
  ]);
  criarAbaPortal_(spreadsheet, 'Histórico', [
    'Data e hora', 'Autor', 'Ação', 'Alvo', 'Detalhes'
  ]);
  criarAbaPortal_(spreadsheet, 'Códigos', [
    'E-mail', 'Finalidade', 'Hash do código', 'Criado em', 'Expira em', 'Tentativas'
  ]);
  criarAbaPortal_(spreadsheet, 'Sessões', [
    'Hash da sessão', 'E-mail', 'Criada em', 'Expira em', 'Revogada em'
  ]);

  // A planilha recém-criada traz uma aba "Sheet1"; removemos a aba vazia
  // depois de criar as abas próprias do portal.
  const defaultSheet = spreadsheet.getSheetByName('Sheet1');
  if (defaultSheet && spreadsheet.getSheets().length > 1) {
    spreadsheet.deleteSheet(defaultSheet);
  }

  properties.setProperty(PORTAL_CONFIG.DATABASE_PROPERTY, spreadsheet.getId());
  properties.setProperty(PORTAL_CONFIG.ADMIN_PROPERTY, email);

  registrarHistoricoPortal_(
    spreadsheet,
    email,
    'CONFIGURAÇÃO INICIAL',
    email,
    'Planilha de cadastro e permissões criada.'
  );

  return {
    configurado: true,
    planilhaId: spreadsheet.getId(),
    planilhaUrl: spreadsheet.getUrl(),
    mensagem: 'Planilha criada. Guarde o link e mantenha o acesso restrito aos administradores.'
  };
}

/**
 * Diagnóstico de configuração. Não expõe dados de fiéis.
 */
function verificarConfiguracaoPortal() {
  const properties = PropertiesService.getScriptProperties();
  const databaseId = properties.getProperty(PORTAL_CONFIG.DATABASE_PROPERTY);
  const adminEmail = properties.getProperty(PORTAL_CONFIG.ADMIN_PROPERTY);

  if (!databaseId || !adminEmail) {
    return {
      configurado: false,
      mensagem: 'Execute configurarPortal() no editor do Apps Script.'
    };
  }

  const spreadsheet = SpreadsheetApp.openById(databaseId);
  return {
    configurado: true,
    administradorConfigurado: Boolean(adminEmail),
    planilhaUrl: spreadsheet.getUrl(),
    abas: spreadsheet.getSheets().map(sheet => sheet.getName())
  };
}

function criarAbaPortal_(spreadsheet, nome, headers) {
  let sheet = spreadsheet.getSheetByName(nome);
  if (!sheet) sheet = spreadsheet.insertSheet(nome);
  sheet.clear();
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, headers.length)
    .setFontWeight('bold')
    .setBackground('#e9e2c9');
  sheet.autoResizeColumns(1, headers.length);
}

function registrarHistoricoPortal_(spreadsheet, autor, acao, alvo, detalhes) {
  const sheet = spreadsheet.getSheetByName('Histórico');
  sheet.appendRow([new Date(), autor, acao, alvo, detalhes]);
}

function normalizarEmailPortal_(email) {
  return String(email || '').trim().toLowerCase();
}
