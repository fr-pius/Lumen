/**
 * Portal da Comunidade — cadastro, confirmação de e-mail e sessões.
 * Não publicar antes de configurar e testar o projeto com a administração.
 */
const PORTAL_CONFIG = {
  APP_NAME: 'Portal da Comunidade',
  DATABASE_PROPERTY: 'PORTAL_DATABASE_ID',
  ADMIN_PROPERTY: 'PORTAL_ADMIN_EMAIL',
  SECRET_PROPERTY: 'PORTAL_OTP_PEPPER',
  CODE_TTL_MINUTES: 10,
  CODE_COOLDOWN_SECONDS: 60,
  CODE_MAX_ATTEMPTS: 5,
  SESSION_TTL_DAYS: 7
};

const PORTAL_HEADERS = {
  'Usuários': ['ID','Nome','E-mail','Telefone','Estado','Data da solicitação','E-mail confirmado em','Aprovado em','Aprovado por','Expira em','Observações'],
  'Permissões': ['E-mail','Operação','Permitido','Concedido por','Concedido em','Expira em','Observações'],
  'Histórico': ['Data e hora','Autor','Ação','Alvo','Detalhes'],
  'Códigos': ['E-mail','Finalidade','Hash do código','Criado em','Expira em','Tentativas','Consumido em','Nome temporário','Telefone temporário'],
  'Sessões': ['Hash da sessão','E-mail','Criada em','Expira em','Revogada em']
};

function doGet() {
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle(PORTAL_CONFIG.APP_NAME)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/** Executar manualmente no editor; usa a conta que está executando a configuração. */
function configurarPortal_() {
  const email = normalizarEmailPortal_(Session.getEffectiveUser().getEmail());
  if (!emailValidoPortal_(email)) throw new Error('Não foi possível identificar o e-mail administrador. Execute com a conta administrativa.');
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty(PORTAL_CONFIG.DATABASE_PROPERTY);
  const ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create('Portal da Comunidade — Cadastro e Permissões');

  Object.keys(PORTAL_HEADERS).forEach(name => criarOuAtualizarAbaPortal_(ss, name, PORTAL_HEADERS[name]));
  const defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && ss.getSheets().length > 1) ss.deleteSheet(defaultSheet);

  props.setProperty(PORTAL_CONFIG.DATABASE_PROPERTY, ss.getId());
  props.setProperty(PORTAL_CONFIG.ADMIN_PROPERTY, email);
  const adminUsers = ss.getSheetByName('Usuários');
  if (!localizarLinhaEmailPortal_(adminUsers, email)) {
    const now = new Date();
    adminUsers.appendRow([Utilities.getUuid(), 'Administrador do Portal', email, '', 'Ativo', now, now, now, email, '', 'Conta administrativa inicial.']);
  }
  if (!props.getProperty(PORTAL_CONFIG.SECRET_PROPERTY)) {
    props.setProperty(PORTAL_CONFIG.SECRET_PROPERTY, Utilities.getUuid() + Utilities.getUuid());
  }
  registrarHistoricoPortal_(ss, email, 'CONFIGURAÇÃO', email, 'Planilha do portal configurada.');
  return { configurado: true, planilhaUrl: ss.getUrl(), abas: ss.getSheets().map(s => s.getName()) };
}

/** Diagnóstico administrativo; função privada, não acessível por google.script.run. */
function verificarConfiguracaoPortal_() {
  const p = PropertiesService.getScriptProperties();
  const id = p.getProperty(PORTAL_CONFIG.DATABASE_PROPERTY);
  const admin = p.getProperty(PORTAL_CONFIG.ADMIN_PROPERTY);
  if (!id || !admin) return { configurado: false };
  const ss = SpreadsheetApp.openById(id);
  return { configurado: true, planilhaUrl: ss.getUrl(), administrador: admin, abas: ss.getSheets().map(s => s.getName()) };
}

function portalSolicitarCadastro(dados) {
  const nome = String(dados && dados.nome || '').trim().replace(/\s+/g, ' ');
  const email = normalizarEmailPortal_(dados && dados.email);
  const telefone = String(dados && dados.telefone || '').trim().slice(0, 40);
  if (nome.length < 2 || nome.length > 120) throw new Error('Informe seu nome completo.');
  if (!emailValidoPortal_(email)) throw new Error('Informe um endereço de e-mail válido.');

  const ss = obterPlanilhaPortal_();
  const users = ss.getSheetByName('Usuários');
  const existing = localizarLinhaEmailPortal_(users, email);
  if (existing) {
    const status = String(users.getRange(existing, 5).getValue() || '');
    if (status === 'Pendente') throw new Error('Já existe uma solicitação pendente para este e-mail.');
    if (status === 'Ativo') throw new Error('Este e-mail já possui cadastro ativo. Utilize Entrar.');
    throw new Error('Este e-mail possui um cadastro anterior. Entre em contato com a administração.');
  }

  const code = criarCodigoPortal_(email, 'CADASTRO', nome, telefone);
  enviarCodigoPortal_(email, code, 'confirmar sua solicitação de cadastro');
  return { ok: true, mensagem: 'Enviamos um código de confirmação para o endereço informado.' };
}

function portalConfirmarCadastro(emailInformado, codigoInformado) {
  const email = normalizarEmailPortal_(emailInformado);
  const code = normalizarCodigoPortal_(codigoInformado);
  if (!emailValidoPortal_(email) || code.length !== 8) throw new Error('E-mail ou código inválido.');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = obterPlanilhaPortal_();
    const codes = ss.getSheetByName('Códigos');
    const row = localizarCodigoPortal_(codes, email, 'CADASTRO_CONVITE');
    validarCodigoPortal_(codes, row, email, 'CADASTRO_CONVITE', code);
    const values = codes.getRange(row, 1, 1, 9).getValues()[0];
    const users = ss.getSheetByName('Usuários');
    if (localizarLinhaEmailPortal_(users, email)) {
      codes.getRange(row, 7).setValue(new Date());
      throw new Error('Já existe um cadastro associado a este e-mail.');
    }
    users.appendRow([Utilities.getUuid(), values[7], email, values[8], 'Pendente', new Date(), new Date(), '', '', '', '']);
    codes.getRange(row, 7).setValue(new Date());
    registrarHistoricoPortal_(ss, email, 'CADASTRO SOLICITADO', email, 'E-mail confirmado; aguardando análise administrativa.');
    return { ok: true, mensagem: 'E-mail confirmado. Sua solicitação aguarda aprovação da administração.' };
  } finally {
    lock.releaseLock();
  }
}

function portalSolicitarLogin(emailInformado) {
  const email = normalizarEmailPortal_(emailInformado);
  if (!emailValidoPortal_(email)) throw new Error('Informe um endereço de e-mail válido.');
  const ss = obterPlanilhaPortal_();
  const users = ss.getSheetByName('Usuários');
  const row = localizarLinhaEmailPortal_(users, email);
  if (row && usuarioAtivoPortal_(users, row)) {
    const code = criarCodigoPortal_(email, 'LOGIN', '', '');
    enviarCodigoPortal_(email, code, 'entrar no Portal da Comunidade');
  }
  return { ok: true, mensagem: 'Se o endereço corresponder a um cadastro ativo, enviaremos um código de acesso.' };
}

function portalConfirmarLogin(emailInformado, codigoInformado) {
  const email = normalizarEmailPortal_(emailInformado);
  const code = normalizarCodigoPortal_(codigoInformado);
  if (!emailValidoPortal_(email) || code.length !== 8) throw new Error('E-mail ou código inválido.');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = obterPlanilhaPortal_();
    const codes = ss.getSheetByName('Códigos');
    const row = localizarCodigoPortal_(codes, email, 'LOGIN');
    validarCodigoPortal_(codes, row, email, 'LOGIN', code);
    const users = ss.getSheetByName('Usuários');
    const userRow = localizarLinhaEmailPortal_(users, email);
    if (!userRow || !usuarioAtivoPortal_(users, userRow)) throw new Error('Cadastro não ativo ou expirado.');
    codes.getRange(row, 7).setValue(new Date());
    const token = Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid();
    const expires = new Date(Date.now() + PORTAL_CONFIG.SESSION_TTL_DAYS * 86400000);
    ss.getSheetByName('Sessões').appendRow([hashPortal_(token), email, new Date(), expires, '']);
    registrarHistoricoPortal_(ss, email, 'LOGIN', email, 'Nova sessão iniciada.');
    return { ok: true, token: token, expiraEm: expires.toISOString() };
  } finally {
    lock.releaseLock();
  }
}

function portalObterInicio(token) {
  const user = validarSessaoPortal_(token);
  if (!user) return { autenticado: false };
  return { autenticado: true, usuario: { nome: user.nome, email: user.email }, mensagem: 'Sua sessão está válida. Os serviços da comunidade serão adicionados aqui.' };
}

function portalEncerrarSessao(token) {
  if (!token) return { ok: true };
  const ss = obterPlanilhaPortal_();
  const sheet = ss.getSheetByName('Sessões');
  const tokenHash = hashPortal_(String(token));
  const last = sheet.getLastRow();
  if (last >= 2) {
    const values = sheet.getRange(2, 1, last - 1, 5).getValues();
    for (let i = values.length - 1; i >= 0; i--) {
      if (values[i][0] === tokenHash && !values[i][4]) {
        sheet.getRange(i + 2, 5).setValue(new Date());
        break;
      }
    }
  }
  return { ok: true };
}

/* Helpers privados — não podem ser chamados diretamente pelo cliente. */
function obterPlanilhaPortal_() {
  const id = PropertiesService.getScriptProperties().getProperty(PORTAL_CONFIG.DATABASE_PROPERTY);
  if (!id) throw new Error('O portal ainda não foi configurado pela administração.');
  return SpreadsheetApp.openById(id);
}

function criarOuAtualizarAbaPortal_(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  const current = sheet.getLastColumn() ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0] : [];
  headers.forEach((header, i) => { if (current[i] !== header) sheet.getRange(1, i + 1).setValue(header); });
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#e9e2c9');
}

function criarCodigoPortal_(email, purpose, nome, telefone) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = obterPlanilhaPortal_().getSheetByName('Códigos');
    const now = Date.now();
    const last = sheet.getLastRow();
    if (last >= 2) {
      const rows = sheet.getRange(2, 1, last - 1, 9).getValues();
      let recent = 0, latest = 0, globalRecent = 0;
      rows.forEach(r => {
        const created = r[3] instanceof Date ? r[3].getTime() : 0;
        if (created > now - 86400000) globalRecent++;
        if (r[0] === email && r[1] === purpose) {
          if (created > now - PORTAL_CONFIG.CODE_COOLDOWN_SECONDS * 1000) latest = Math.max(latest, created);
          if (created > now - 86400000) recent++;
        }
      });
      if (latest) throw new Error('Aguarde um minuto antes de solicitar outro código.');
      if (recent >= 8) throw new Error('Limite diário de códigos atingido. Tente novamente amanhã.');
      if (globalRecent >= 80) throw new Error('O limite diário de envios do portal foi atingido. Tente novamente amanhã.');
      if (MailApp.getRemainingDailyQuota() < 1) throw new Error('O envio de e-mails está temporariamente indisponível. Tente novamente mais tarde.');
    }
    const randomHex = Utilities.getUuid().replace(/-/g, '').slice(0, 12);
    const code = String(parseInt(randomHex, 16) % 100000000).padStart(8, '0');
    const pepper = PropertiesService.getScriptProperties().getProperty(PORTAL_CONFIG.SECRET_PROPERTY);
    if (!pepper) throw new Error('Configuração de segurança incompleta. Contate a administração.');
    sheet.appendRow([email, purpose, hashPortal_(email + '|' + purpose + '|' + code + '|' + pepper), new Date(), new Date(now + PORTAL_CONFIG.CODE_TTL_MINUTES * 60000), 0, '', nome, telefone]);
    return code;
  } finally {
    lock.releaseLock();
  }
}

function enviarCodigoPortal_(email, code, finalidade) {
  MailApp.sendEmail({
    to: email,
    subject: 'Portal da Comunidade — código de acesso',
    body: 'Seu código para ' + finalidade + ' é:\n\n' + code + '\n\nO código expira em ' + PORTAL_CONFIG.CODE_TTL_MINUTES + ' minutos e pode ser usado uma única vez. Se não solicitou esta mensagem, ignore-a.',
    name: PORTAL_CONFIG.APP_NAME
  });
}

function localizarCodigoPortal_(sheet, email, purpose) {
  const last = sheet.getLastRow();
  if (last < 2) throw new Error('Código inválido ou expirado.');
  const rows = sheet.getRange(2, 1, last - 1, 9).getValues();
  for (let i = rows.length - 1; i >= 0; i--) {
    if (rows[i][0] === email && rows[i][1] === purpose && !rows[i][6]) return i + 2;
  }
  throw new Error('Código inválido ou expirado.');
}

function validarCodigoPortal_(sheet, row, email, purpose, code) {
  const r = sheet.getRange(row, 1, 1, 9).getValues()[0];
  if (r[6]) throw new Error('Código já utilizado.');
  if (!(r[4] instanceof Date) || r[4].getTime() < Date.now()) throw new Error('Código expirado.');
  const attempts = Number(r[5] || 0);
  if (attempts >= PORTAL_CONFIG.CODE_MAX_ATTEMPTS) throw new Error('Limite de tentativas atingido.');
  const pepper = PropertiesService.getScriptProperties().getProperty(PORTAL_CONFIG.SECRET_PROPERTY);
  const expected = hashPortal_(email + '|' + purpose + '|' + code + '|' + pepper);
  if (expected !== r[2]) {
    sheet.getRange(row, 6).setValue(attempts + 1);
    throw new Error('Código incorreto.');
  }
}

function validarSessaoPortal_(token) {
  if (!token || String(token).length < 40) return null;
  const ss = obterPlanilhaPortal_();
  const sheet = ss.getSheetByName('Sessões');
  const last = sheet.getLastRow();
  if (last < 2) return null;
  const tokenHash = hashPortal_(String(token));
  const rows = sheet.getRange(2, 1, last - 1, 5).getValues();
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    if (r[0] !== tokenHash) continue;
    if (r[4] || !(r[3] instanceof Date) || r[3].getTime() < Date.now()) return null;
    const users = ss.getSheetByName('Usuários');
    const userRow = localizarLinhaEmailPortal_(users, r[1]);
    if (!userRow || !usuarioAtivoPortal_(users, userRow)) return null;
    return { email: r[1], nome: String(users.getRange(userRow, 2).getValue() || '') };
  }
  return null;
}

function usuarioAtivoPortal_(sheet, row) {
  if (String(sheet.getRange(row, 5).getValue() || '') !== 'Ativo') return false;
  const exp = sheet.getRange(row, 10).getValue();
  return !(exp instanceof Date) || exp.getTime() > Date.now();
}

function localizarLinhaEmailPortal_(sheet, email) {
  const last = sheet.getLastRow();
  if (last < 2) return 0;
  const rows = sheet.getRange(2, 3, last - 1, 1).getValues();
  for (let i = 0; i < rows.length; i++) if (normalizarEmailPortal_(rows[i][0]) === email) return i + 2;
  return 0;
}

function registrarHistoricoPortal_(ss, autor, acao, alvo, detalhes) {
  ss.getSheetByName('Histórico').appendRow([new Date(), autor, acao, alvo, detalhes]);
}

function hashPortal_(value) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(value), Utilities.Charset.UTF_8);
  return bytes.map(b => ('0' + ((b + 256) % 256).toString(16)).slice(-2)).join('');
}

function normalizarEmailPortal_(email) { return String(email || '').trim().toLowerCase(); }
function normalizarCodigoPortal_(code) { return String(code || '').replace(/\D/g, '').trim(); }
function emailValidoPortal_(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); }
