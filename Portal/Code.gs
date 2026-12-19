/**
 * Portal Lumen — cadastro, confirmação de e-mail e sessões.
 * Não publicar antes de configurar e testar o projeto com a administração.
 */
const PORTAL_CONFIG = {
  APP_NAME: 'Portal Lumen',
  DATABASE_PROPERTY: 'PORTAL_DATABASE_ID',
  ADMIN_PROPERTY: 'PORTAL_ADMIN_EMAIL',
  SECRET_PROPERTY: 'PORTAL_OTP_PEPPER',
  CODE_TTL_MINUTES: 10,
  CODE_COOLDOWN_SECONDS: 60,
  CODE_MAX_ATTEMPTS: 5,
  SESSION_TTL_MONTHS: 6, // sessão e autorização persistente válidas por seis meses
  DEVICE_TTL_MONTHS: 6 // autorização do dispositivo, contada da confirmação por e-mail
};

const PORTAL_HEADERS = {
  'Usuários': ['ID','Nome','E-mail','Telefone','Estado','Data da solicitação','E-mail confirmado em','Aprovado em','Aprovado por','Expira em','Observações'],
  'Permissões': ['E-mail','Operação','Permitido','Concedido por','Concedido em','Expira em','Observações'],
  'Histórico': ['Data e hora','Autor','Ação','Alvo','Detalhes'],
  'Códigos': ['E-mail','Finalidade','Hash do código','Criado em','Expira em','Tentativas','Consumido em','Nome temporário','Telefone temporário','Hash do convite'],
  'Convites': ['Hash do convite','E-mail convidado','Criado por','Criado em','Expira em','Utilizado em','Revogado em'],
  'Sessões': ['Hash da sessão','E-mail','Criada em','Expira em','Revogada em'],
  'Dispositivos': ['E-mail','ID do dispositivo','Hash da credencial','Autorizado em','Último acesso','Revogado em','Identificação amigável','Expira em'],
  'Figurinhas': ['ID','Nome','Número','Pasta do Drive ID','Imagem','Moldura GitHub','Título','Explicação','Breve descrição','Canto esquerdo','Canto direito','Dimensão (cm)','Cor de fundo','Ajuste automático','Layout JSON','Estado','Atualizado por','Atualizado em'],
  'Conquistas': ['ID do usuário','ID da figurinha','Nome','Data','Conquistada em','Estado']
};

function doGet(e) {
  const params = e && e.parameter ? e.parameter : {};
  // Página provisória independente: não inicializa nem consulta a sessão do Portal.
  if (String(params.albumPublico || '') === '1') {
    return HtmlService.createTemplateFromFile('AlbumPublic').evaluate()
      .setTitle('Álbum de Conquistas — Mosteiro da Santa Cruz')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  const template = HtmlService.createTemplateFromFile('Index');
  // Captura o convite no servidor, antes de qualquer redirecionamento do Web App.
  template.conviteInicial = String(params.convite || '');
  template.diagnosticoInicial = String(params.diagnostico || '');
  return template.evaluate()
    .setTitle(PORTAL_CONFIG.APP_NAME)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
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
  const ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create('Portal Lumen — Cadastro e Permissões');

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

/** Ponto de entrada público para executar a configuração inicial pelo editor. */
function configurarPortal() {
  return configurarPortal_();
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

function portalSolicitarCadastro(dados, convite) {
  const nome = String(dados && dados.nome || '').trim().replace(/\s+/g, ' ');
  const email = normalizarEmailPortal_(dados && dados.email);
  const telefone = String(dados && dados.telefone || '').trim().slice(0, 40);
  if (nome.length < 2 || nome.length > 120) throw new Error('Informe seu nome completo.');
  if (!emailValidoPortal_(email)) throw new Error('Informe um endereço de e-mail válido.');

  const ss = obterPlanilhaPortal_();
  const conviteValido = obterConviteValidoPortal_(convite, email);
  const users = ss.getSheetByName('Usuários');
  const existing = localizarLinhaEmailPortal_(users, email);
  if (existing) {
    const status = String(users.getRange(existing, 5).getValue() || '');
    if (status === 'Pendente') throw new Error('Já existe uma solicitação pendente para este e-mail.');
    if (status === 'Ativo') throw new Error('Este e-mail já possui cadastro ativo. Utilize Entrar.');
    throw new Error('Este e-mail possui um cadastro anterior. Entre em contato com a administração.');
  }

  const code = criarCodigoPortal_(email, 'CADASTRO_CONVITE', nome, telefone, conviteValido.hash);
  enviarCodigoPortal_(email, code, 'confirmar sua solicitação de cadastro');
  return { ok: true, mensagem: 'Enviamos um código de confirmação para o endereço informado.' };
}

function portalConfirmarCadastro(emailInformado, codigoInformado, deviceIdInformado) {
  const email = normalizarEmailPortal_(emailInformado);
  const code = normalizarCodigoPortal_(codigoInformado);
  const deviceId = normalizarIdDispositivoPortal_(deviceIdInformado);
  if (!emailValidoPortal_(email) || code.length !== 8) throw new Error('E-mail ou código inválido.');
  if (!deviceId) throw new Error('Não foi possível identificar este navegador. Atualize a página e tente novamente.');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = obterPlanilhaPortal_();
    const codes = ss.getSheetByName('Códigos');
    const row = localizarCodigoPortal_(codes, email, 'CADASTRO_CONVITE');
    validarCodigoPortal_(codes, row, email, 'CADASTRO_CONVITE', code);
    const values = codes.getRange(row, 1, 1, 10).getValues()[0];
    const inviteSheet = ss.getSheetByName('Convites');
    const inviteRow = localizarConviteHashPortal_(inviteSheet, values[9], email);
    if (!inviteRow) throw new Error('O convite expirou, foi revogado ou já foi utilizado. Solicite novo convite à administração.');
    const users = ss.getSheetByName('Usuários');
    if (localizarLinhaEmailPortal_(users, email)) {
      codes.getRange(row, 7).setValue(new Date());
      throw new Error('Já existe um cadastro associado a este e-mail.');
    }

    const inviteData = inviteSheet.getRange(inviteRow, 1, 1, 7).getValues()[0];
    const now = new Date();
    users.appendRow([Utilities.getUuid(), values[7], email, values[8], 'Ativo', now, now, now, inviteData[2], '', 'Cadastro inicial por convite; permissões básicas.']);
    codes.getRange(row, 7).setValue(now);
    inviteSheet.getRange(inviteRow, 6).setValue(now);

    // A confirmação do e-mail também autoriza o primeiro navegador e inicia a sessão.
    const devices = ss.getSheetByName('Dispositivos');
    const deviceLast = devices.getLastRow();
    if (deviceLast >= 2) {
      const deviceRows = devices.getRange(2, 1, deviceLast - 1, 7).getValues();
      deviceRows.forEach((r, i) => {
        if (normalizarEmailPortal_(r[0]) === email && !r[5]) devices.getRange(i + 2, 6).setValue(now);
      });
    }
    const credential = Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid();
    const deviceExpiry = calcularExpiracaoDispositivoPortal_(now);
    devices.appendRow([email, deviceId, hashPortal_(credential), now, now, '', 'Navegador autorizado', deviceExpiry]);
    revogarSessoesEmailPortal_(ss, email, now);
    const session = criarSessaoPortal_(ss, email, now);

    registrarHistoricoPortal_(ss, email, 'CADASTRO E PRIMEIRO ACESSO', email, 'E-mail confirmado; cadastro básico ativado e primeiro dispositivo autorizado.');
    return {
      ok: true,
      token: session.token,
      expiraEm: session.expiraEm,
      deviceCredential: credential,
      mensagem: 'E-mail confirmado. Seu cadastro está ativo e o Portal Lumen já está aberto.'
    };
  } finally {
    lock.releaseLock();
  }
}

function portalValidarConvite(token) {
  const raw = String(token || '').trim();
  if (raw.length < 40 || raw.length > 200) return { valido: false, motivo: 'FORMATO_INVALIDO' };

  const sheet = obterPlanilhaPortal_().getSheetByName('Convites');
  if (!sheet) throw new Error('A aba "Convites" não existe na planilha do Portal.');

  const hash = hashPortal_(raw);
  const last = sheet.getLastRow();
  if (last < 2) return { valido: false, motivo: 'NAO_ENCONTRADO' };

  const rows = sheet.getRange(2, 1, last - 1, 7).getValues();
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    if (String(r[0] || '').trim() !== hash) continue;

    if (r[5]) return { valido: false, motivo: 'UTILIZADO' };
    if (r[6]) return { valido: false, motivo: 'REVOGADO' };
    if (!(r[4] instanceof Date) || r[4].getTime() <= Date.now()) {
      return { valido: false, motivo: 'EXPIRADO' };
    }
    return {
      valido: true,
      email: normalizarEmailPortal_(r[1]),
      expiraEm: r[4].toISOString()
    };
  }

  return { valido: false, motivo: 'NAO_ENCONTRADO' };
}

function portalAdminCriarConvite(tokenSessao, emailInformado, horasValidade) {
  const admin = validarAdministradorPortal_(tokenSessao);
  const email = normalizarEmailPortal_(emailInformado);
  if (!emailValidoPortal_(email)) throw new Error('Informe o e-mail do fiel convidado.');
  const hours = Math.max(1, Math.min(168, Math.floor(Number(horasValidade) || 72)));
  const ss = obterPlanilhaPortal_();
  const users = ss.getSheetByName('Usuários');
  const existing = localizarLinhaEmailPortal_(users, email);
  if (existing && String(users.getRange(existing, 5).getValue()) === 'Ativo') throw new Error('Este e-mail já possui cadastro ativo.');
  const raw = Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid();
  const hash = hashPortal_(raw);
  const expiry = new Date(Date.now() + hours * 3600000);
  ss.getSheetByName('Convites').appendRow([hash, email, admin.email, new Date(), expiry, '', '']);
  const url = ScriptApp.getService().getUrl() + '?convite=' + encodeURIComponent(raw);
  MailApp.sendEmail({to: email, subject: 'Convite — Portal Lumen', name: PORTAL_CONFIG.APP_NAME,
    body: 'Você foi convidado a ingressar no Portal Lumen do Mosteiro da Santa Cruz.\n\nUse este link para realizar seu cadastro básico:\n' + url + '\n\nO convite é pessoal, de uso único e expira em ' + expiry.toLocaleString('pt-BR') + '. Se não esperava este convite, ignore esta mensagem.'});
  registrarHistoricoPortal_(ss, admin.email, 'CONVITE CRIADO', email, 'Validade: ' + hours + ' horas.');
  return {ok:true, mensagem:'Convite enviado para ' + email + '.', expiraEm:expiry.toISOString()};
}

function portalAdminListarConvites(tokenSessao) {
  validarAdministradorPortal_(tokenSessao);
  const sheet = obterPlanilhaPortal_().getSheetByName('Convites');
  const last = sheet.getLastRow();
  if (last < 2) return [];
  return sheet.getRange(2,1,last-1,7).getValues().map(r=>({
    hash:r[0], email:r[1], criadoPor:r[2],
    criadoEm:r[3] instanceof Date ? r[3].toISOString() : '',
    expiraEm:r[4] instanceof Date ? r[4].toISOString() : '',
    utilizado:!!r[5], revogado:!!r[6]
  })).reverse().slice(0,50);
}

function portalAdminListarUsuarios(tokenSessao) {
  validarAdministradorPortal_(tokenSessao);
  const ss = obterPlanilhaPortal_();
  const sheet = ss.getSheetByName('Usuários');
  const last = sheet.getLastRow();
  if (last < 2) return [];
  const adminEmail = normalizarEmailPortal_(PropertiesService.getScriptProperties().getProperty(PORTAL_CONFIG.ADMIN_PROPERTY));
  const now = Date.now();
  return sheet.getRange(2, 1, last - 1, 11).getValues().map(r => {
    const email = normalizarEmailPortal_(r[2]);
    const expira = r[9] instanceof Date ? r[9] : null;
    let estado = String(r[4] || 'Indefinido');
    if (estado === 'Ativo' && expira && expira.getTime() <= now) estado = 'Expirado';
    return {
      nome: String(r[1] || ''),
      email: email,
      estado: estado,
      cadastradoEm: r[5] instanceof Date ? r[5].toISOString() : '',
      administrador: email === adminEmail
    };
  }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** Suspende ou reativa uma conta. A suspensão invalida sessões e dispositivos imediatamente. */
function portalAdminAlterarEstadoUsuario(tokenSessao, emailInformado, acao) {
  const admin = validarAdministradorPortal_(tokenSessao);
  const email = normalizarEmailPortal_(emailInformado);
  const operacao = String(acao || '').trim().toLowerCase();
  if (!emailValidoPortal_(email)) throw new Error('Usuário inválido.');
  const configuredAdmin = normalizarEmailPortal_(PropertiesService.getScriptProperties().getProperty(PORTAL_CONFIG.ADMIN_PROPERTY));
  if (email === configuredAdmin) throw new Error('A conta administrativa principal não pode ser suspensa por esta ferramenta.');
  if (operacao !== 'suspender' && operacao !== 'reativar') throw new Error('Ação administrativa inválida.');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = obterPlanilhaPortal_();
    const users = ss.getSheetByName('Usuários');
    const row = localizarLinhaEmailPortal_(users, email);
    if (!row) throw new Error('Usuário não encontrado.');
    const estadoAtual = String(users.getRange(row, 5).getValue() || '');
    const novoEstado = operacao === 'suspender' ? 'Suspenso' : 'Ativo';
    if (operacao === 'suspender' && estadoAtual !== 'Ativo') throw new Error('Somente usuários ativos podem ser suspensos.');
    if (operacao === 'reativar' && estadoAtual !== 'Suspenso') throw new Error('Somente usuários suspensos podem ser reativados.');

    const now = new Date();
    users.getRange(row, 5).setValue(novoEstado);
    if (operacao === 'suspender') {
      revogarSessoesEmailPortal_(ss, email, now);
      const devices = ss.getSheetByName('Dispositivos');
      const lastDevice = devices.getLastRow();
      if (lastDevice >= 2) {
        const rows = devices.getRange(2, 1, lastDevice - 1, 8).getValues();
        rows.forEach((r, i) => {
          if (normalizarEmailPortal_(r[0]) === email && !r[5]) devices.getRange(i + 2, 6).setValue(now);
        });
      }
      const codes = ss.getSheetByName('Códigos');
      const lastCode = codes.getLastRow();
      if (lastCode >= 2) {
        const rows = codes.getRange(2, 1, lastCode - 1, 10).getValues();
        rows.forEach((r, i) => {
          if (normalizarEmailPortal_(r[0]) === email && !r[6]) codes.getRange(i + 2, 7).setValue(now);
        });
      }
    }
    registrarHistoricoPortal_(ss, admin.email,
      operacao === 'suspender' ? 'USUÁRIO SUSPENSO' : 'USUÁRIO REATIVADO',
      email,
      operacao === 'suspender'
        ? 'Acesso suspenso; sessões, dispositivos autorizados e códigos pendentes revogados.'
        : 'Acesso reativado; será necessária nova confirmação por e-mail no próximo acesso.');
    return {ok: true, estado: novoEstado};
  } finally {
    lock.releaseLock();
  }
}

function portalAdminRevogarConvite(tokenSessao, hash) {
  const admin = validarAdministradorPortal_(tokenSessao);
  const sheet = obterPlanilhaPortal_().getSheetByName('Convites');
  const row = localizarConviteHashPortal_(sheet, String(hash || ''), '');
  if (!row) throw new Error('Convite não encontrado, expirado ou já encerrado.');
  const data = sheet.getRange(row,1,1,7).getValues()[0];
  sheet.getRange(row,7).setValue(new Date());
  registrarHistoricoPortal_(obterPlanilhaPortal_(),admin.email,'CONVITE REVOGADO',data[1],'Convite revogado pela administração.');
  return {ok:true};
}

function validarAdministradorPortal_(token) {
  const user = validarSessaoPortal_(token);
  const configured = normalizarEmailPortal_(PropertiesService.getScriptProperties().getProperty(PORTAL_CONFIG.ADMIN_PROPERTY));
  if (!user || !configured || user.email !== configured) throw new Error('Operação reservada à administração.');
  return user;
}

function obterConviteValidoPortal_(token, email) {
  const raw = String(token || '').trim();
  if (raw.length < 40 || raw.length > 200) throw new Error('O cadastro só pode ser iniciado por um convite válido.');
  const sheet = obterPlanilhaPortal_().getSheetByName('Convites');
  const row = localizarConviteHashPortal_(sheet, hashPortal_(raw), email);
  if (!row) throw new Error('Convite inválido, expirado, revogado ou destinado a outro e-mail.');
  return {hash:hashPortal_(raw), row:row};
}

function localizarConviteHashPortal_(sheet, hash, email) {
  if (!hash) return 0;
  const last = sheet.getLastRow();
  if (last < 2) return 0;
  const rows = sheet.getRange(2,1,last-1,7).getValues();
  for (let i=rows.length-1;i>=0;i--) {
    const r=rows[i];
    if (r[0] !== hash || (email && normalizarEmailPortal_(r[1]) !== email)) continue;
    if (r[5] || r[6] || !(r[4] instanceof Date) || r[4].getTime() <= Date.now()) return 0;
    return i+2;
  }
  return 0;
}

function portalSolicitarLogin(emailInformado) {
  const email = normalizarEmailPortal_(emailInformado);
  if (!emailValidoPortal_(email)) throw new Error('Informe um endereço de e-mail válido.');
  const ss = obterPlanilhaPortal_();
  const users = ss.getSheetByName('Usuários');
  const row = localizarLinhaEmailPortal_(users, email);
  if (row && usuarioAtivoPortal_(users, row)) {
    const code = criarCodigoPortal_(email, 'LOGIN', '', '');
    enviarCodigoPortal_(email, code, 'entrar no Portal Lumen');
  }
  return { ok: true, mensagem: 'Se este e-mail estiver cadastrado e ativo, um código de acesso foi enviado. Confira sua caixa de entrada.' };
}

function portalConfirmarLogin(emailInformado, codigoInformado, deviceIdInformado) {
  const email = normalizarEmailPortal_(emailInformado);
  const code = normalizarCodigoPortal_(codigoInformado);
  const deviceId = normalizarIdDispositivoPortal_(deviceIdInformado);
  if (!emailValidoPortal_(email) || code.length !== 8) throw new Error('E-mail ou código inválido.');
  if (!deviceId) throw new Error('Não foi possível identificar este navegador. Atualize a página e tente novamente.');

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

    const now = new Date();
    const devices = ss.getSheetByName('Dispositivos');
    const deviceLast = devices.getLastRow();
    if (deviceLast >= 2) {
      const rows = devices.getRange(2, 1, deviceLast - 1, 7).getValues();
      rows.forEach((r, i) => {
        if (normalizarEmailPortal_(r[0]) === email && !r[5]) {
          devices.getRange(i + 2, 6).setValue(now);
        }
      });
    }

    const credential = Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid();
    const deviceExpiry = calcularExpiracaoDispositivoPortal_(now);
    devices.appendRow([email, deviceId, hashPortal_(credential), now, now, '', 'Navegador autorizado', deviceExpiry]);
    revogarSessoesEmailPortal_(ss, email, now);

    codes.getRange(row, 7).setValue(now);
    const session = criarSessaoPortal_(ss, email, now);
    registrarHistoricoPortal_(ss, email, 'DISPOSITIVO AUTORIZADO', email, 'Novo dispositivo autorizado após confirmação por e-mail; autorizações anteriores revogadas.');
    return { ok: true, token: session.token, expiraEm: session.expiraEm, deviceCredential: credential };
  } finally {
    lock.releaseLock();
  }
}

/** Verifica um dispositivo já autorizado e inicia uma nova sessão sem novo código por e-mail. */
function portalEntrarDispositivo(emailInformado, deviceIdInformado, credentialInformada) {
  const email = normalizarEmailPortal_(emailInformado);
  const deviceId = normalizarIdDispositivoPortal_(deviceIdInformado);
  const credential = String(credentialInformada || '');
  if (!emailValidoPortal_(email) || !deviceId || credential.length < 40 || credential.length > 200) {
    return { autenticado: false };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = obterPlanilhaPortal_();
    const users = ss.getSheetByName('Usuários');
    const userRow = localizarLinhaEmailPortal_(users, email);
    if (!userRow || !usuarioAtivoPortal_(users, userRow)) return { autenticado: false };

    const sheet = ss.getSheetByName('Dispositivos');
    const last = sheet.getLastRow();
    if (last < 2) return { autenticado: false };
    const rows = sheet.getRange(2, 1, last - 1, Math.max(8, sheet.getLastColumn())).getValues();
    for (let i = rows.length - 1; i >= 0; i--) {
      const r = rows[i];
      if (normalizarEmailPortal_(r[0]) !== email || r[1] !== deviceId) continue;
      if (r[5] || r[2] !== hashPortal_(credential)) return { autenticado: false };
      const now = new Date();
      const deviceExpiry = r[7] instanceof Date ? r[7] : calcularExpiracaoDispositivoPortal_(r[3]);
      if (!(deviceExpiry instanceof Date) || deviceExpiry.getTime() <= now.getTime()) {
        sheet.getRange(i + 2, 6).setValue(now);
        return { autenticado: false };
      }
      if (!(r[7] instanceof Date)) sheet.getRange(i + 2, 8).setValue(deviceExpiry);
      sheet.getRange(i + 2, 5).setValue(now);
      const session = criarSessaoPortal_(ss, email, now, deviceExpiry);
      return { autenticado: true, token: session.token, expiraEm: session.expiraEm };
    }
    return { autenticado: false };
  } finally {
    lock.releaseLock();
  }
}

function criarSessaoPortal_(ss, email, now, limiteExpiracao) {
  const token = Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid();
  // Usa meses de calendário, não 180/182 dias, para cumprir o prazo experimental de seis meses.
  const prazoPadrao = calcularExpiracaoSessaoPortal_(now);
  const expires = limiteExpiracao instanceof Date && limiteExpiracao.getTime() < prazoPadrao.getTime()
    ? limiteExpiracao
    : prazoPadrao;
  ss.getSheetByName('Sessões').appendRow([hashPortal_(token), email, now, expires, '']);
  return { token: token, expiraEm: expires.toISOString() };
}

function revogarSessoesEmailPortal_(ss, email, now) {
  const sheet = ss.getSheetByName('Sessões');
  const last = sheet.getLastRow();
  if (last < 2) return;
  const rows = sheet.getRange(2, 1, last - 1, 5).getValues();
  rows.forEach((r, i) => {
    if (normalizarEmailPortal_(r[1]) === email && !r[4]) sheet.getRange(i + 2, 5).setValue(now);
  });
}

/** Revoga o dispositivo associado à sessão atual; o próximo acesso exigirá código por e-mail. */
function portalRevogarMeuDispositivo(tokenSessao) {
  const user = validarSessaoPortal_(tokenSessao);
  if (!user) throw new Error('Sessão inválida ou expirada.');
  const ss = obterPlanilhaPortal_();
  const now = new Date();
  const sheet = ss.getSheetByName('Dispositivos');
  const last = sheet.getLastRow();
  if (last >= 2) {
    const rows = sheet.getRange(2, 1, last - 1, 7).getValues();
    rows.forEach((r, i) => {
      if (normalizarEmailPortal_(r[0]) === user.email && !r[5]) sheet.getRange(i + 2, 6).setValue(now);
    });
  }
  revogarSessoesEmailPortal_(ss, user.email, now);
  registrarHistoricoPortal_(ss, user.email, 'DISPOSITIVO REVOGADO', user.email, 'O usuário revogou seu dispositivo autorizado.');
  return { ok: true };
}

/** Revogação administrativa de todas as autorizações e sessões de um usuário. */
function portalAdminRevogarDispositivo(tokenSessao, emailInformado) {
  const admin = validarAdministradorPortal_(tokenSessao);
  const email = normalizarEmailPortal_(emailInformado);
  if (!emailValidoPortal_(email)) throw new Error('E-mail inválido.');
  const ss = obterPlanilhaPortal_();
  const now = new Date();
  const sheet = ss.getSheetByName('Dispositivos');
  const last = sheet.getLastRow();
  if (last >= 2) {
    const rows = sheet.getRange(2, 1, last - 1, 7).getValues();
    rows.forEach((r, i) => {
      if (normalizarEmailPortal_(r[0]) === email && !r[5]) sheet.getRange(i + 2, 6).setValue(now);
    });
  }
  revogarSessoesEmailPortal_(ss, email, now);
  registrarHistoricoPortal_(ss, admin.email, 'DISPOSITIVO REVOGADO PELA ADMINISTRAÇÃO', email, 'Todas as autorizações de dispositivo e sessões foram revogadas.');
  return { ok: true };
}

function calcularExpiracaoDispositivoPortal_(authorizedAt) {
  return calcularExpiracaoMesesPortal_(authorizedAt, PORTAL_CONFIG.DEVICE_TTL_MONTHS);
}

function calcularExpiracaoSessaoPortal_(createdAt) {
  return calcularExpiracaoMesesPortal_(createdAt, PORTAL_CONFIG.SESSION_TTL_MONTHS);
}

function calcularExpiracaoMesesPortal_(dateValue, months) {
  if (!(dateValue instanceof Date) || isNaN(dateValue.getTime())) return null;
  const expiry = new Date(dateValue.getTime());
  const day = expiry.getDate();
  expiry.setDate(1);
  expiry.setMonth(expiry.getMonth() + months);
  const lastDay = new Date(expiry.getFullYear(), expiry.getMonth() + 1, 0).getDate();
  expiry.setDate(Math.min(day, lastDay));
  return expiry;
}

function normalizarIdDispositivoPortal_(value) {
  const id = String(value || '').trim();
  return /^[a-zA-Z0-9-]{20,80}$/.test(id) ? id : '';
}



/* Horários das Missas: programação semanal editável na base central do Portal. */
const HORARIOS_HEADERS = ['ID','Data','Horário','Sacerdote','Tipo','Tema','Observação','Atualizado por','Atualizado em'];

function horariosObterAba_() {
  const ss = obterPlanilhaPortal_();
  let sheet = ss.getSheetByName('Horários');
  if (!sheet) {
    sheet = ss.insertSheet('Horários');
    sheet.getRange(1, 1, 1, HORARIOS_HEADERS.length).setValues([HORARIOS_HEADERS]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HORARIOS_HEADERS.length).setFontWeight('bold').setBackground('#e9e2c9');
  }
  return sheet;
}

function horariosValidarData_(value) {
  const date = String(value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Informe uma data válida.');
  const p = date.split('-').map(Number);
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  if (d.getUTCFullYear() !== p[0] || d.getUTCMonth() !== p[1] - 1 || d.getUTCDate() !== p[2]) throw new Error('A data informada não existe.');
  return date;
}

function portalListarHorarios(token, inicio, fim) {
  if (!validarSessaoPortal_(token)) throw new Error('Sua sessão expirou. Entre novamente.');
  const start = horariosValidarData_(inicio), end = horariosValidarData_(fim);
  if (end < start) throw new Error('O intervalo de consulta é inválido.');
  const sheet = horariosObterAba_(), last = sheet.getLastRow();
  if (last < 2) return [];
  return sheet.getRange(2, 1, last - 1, HORARIOS_HEADERS.length).getValues()
    .filter(r => {
      const date = r[1] instanceof Date ? Utilities.formatDate(r[1], Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(r[1] || '').trim();
      return date >= start && date <= end;
    })
    .map(r => ({
      id:String(r[0] || ''),
      data:r[1] instanceof Date ? Utilities.formatDate(r[1], Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(r[1] || ''),
      horario:String(r[2] || ''), sacerdote:String(r[3] || ''),
      tipo:String(r[4] || 'PRIVADA'), tema:String(r[5] || ''),
      observacao:String(r[6] || '')
    }))
    .sort((a,b) => a.data.localeCompare(b.data) || a.horario.localeCompare(b.horario) || a.sacerdote.localeCompare(b.sacerdote,'pt-BR'));
}

function portalAdminSalvarHorario(token, dados) {
  const admin = validarAdministradorPortal_(token);
  if (!dados || typeof dados !== 'object') throw new Error('Dados da celebração não recebidos.');
  const date = horariosValidarData_(dados.data);
  const time = String(dados.horario || '').trim();
  const priest = String(dados.sacerdote || '').trim().replace(/\s+/g, ' ');
  const type = String(dados.tipo || '').trim().toUpperCase();
  const theme = String(dados.tema || '').trim().slice(0, 240);
  const note = String(dados.observacao || '').trim().slice(0, 500);
  const id = String(dados.id || '').trim();
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('Informe o horário no formato HH:MM.');
  if (!priest || priest.length > 120) throw new Error('Informe o nome do sacerdote.');
  if (type !== 'CONVENTUAL' && type !== 'PRIVADA') throw new Error('Selecione o tipo de Missa.');
  if (id && !/^[a-zA-Z0-9-]{10,80}$/.test(id)) throw new Error('Identificador inválido.');
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const sheet = horariosObterAba_(), last = sheet.getLastRow();
    let row = 0;
    if (id && last >= 2) {
      const ids = sheet.getRange(2,1,last-1,1).getValues();
      for (let i=ids.length-1;i>=0;i--) if (String(ids[i][0]) === id) { row=i+2; break; }
      if (!row) throw new Error('Esta celebração não foi encontrada. Atualize a programação.');
    }
    const eventId = id || Utilities.getUuid();
    const values = [[eventId,date,time,priest,type,type === 'CONVENTUAL' ? theme : '',note,admin.email,new Date()]];
    if (row) sheet.getRange(row,1,1,HORARIOS_HEADERS.length).setValues(values);
    else sheet.appendRow(values[0]);
    registrarHistoricoPortal_(obterPlanilhaPortal_(),admin.email,row ? 'HORÁRIO ALTERADO' : 'HORÁRIO CADASTRADO',date+' '+time,(type === 'CONVENTUAL' ? 'Missa conventual — '+theme : 'Missa privada')+'; sacerdote: '+priest);
    return {ok:true,id:eventId,mensagem:row ? 'Horário atualizado.' : 'Horário cadastrado.'};
  } finally { lock.releaseLock(); }
}

function portalAdminExcluirHorario(token, idInformado) {
  const admin = validarAdministradorPortal_(token);
  const id = String(idInformado || '').trim();
  if (!/^[a-zA-Z0-9-]{10,80}$/.test(id)) throw new Error('Identificador inválido.');
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const sheet = horariosObterAba_(), last = sheet.getLastRow();
    if (last < 2) throw new Error('Celebração não encontrada.');
    const rows = sheet.getRange(2,1,last-1,HORARIOS_HEADERS.length).getValues();
    for (let i=rows.length-1;i>=0;i--) if (String(rows[i][0]) === id) {
      const label = String(rows[i][1])+' '+String(rows[i][2]);
      sheet.deleteRow(i+2);
      registrarHistoricoPortal_(obterPlanilhaPortal_(),admin.email,'HORÁRIO EXCLUÍDO',label,'Registro '+id);
      return {ok:true,mensagem:'Celebração removida.'};
    }
    throw new Error('Celebração não encontrada. Atualize a programação.');
  } finally { lock.releaseLock(); }
}

function portalObterInicio(token) {
  const user = validarSessaoPortal_(token);
  if (!user) return { autenticado: false };
  const admin = normalizarEmailPortal_(PropertiesService.getScriptProperties().getProperty(PORTAL_CONFIG.ADMIN_PROPERTY)) === user.email;
  return { autenticado: true, usuario: { nome: user.nome, email: user.email }, administrador: admin, mensagem: 'Sua sessão está válida. Você tem acesso à área básica da comunidade.' };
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

function criarCodigoPortal_(email, purpose, nome, telefone, inviteHash) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = obterPlanilhaPortal_().getSheetByName('Códigos');
    const now = Date.now();
    const last = sheet.getLastRow();
    if (last >= 2) {
      const rows = sheet.getRange(2, 1, last - 1, 10).getValues();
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
    sheet.appendRow([email, purpose, hashPortal_(email + '|' + purpose + '|' + code + '|' + pepper), new Date(), new Date(now + PORTAL_CONFIG.CODE_TTL_MINUTES * 60000), 0, '', nome, telefone, inviteHash || '']);
    return code;
  } finally {
    lock.releaseLock();
  }
}

function enviarCodigoPortal_(email, code, finalidade) {
  MailApp.sendEmail({
    to: email,
    subject: 'Portal Lumen — código de acesso',
    body: 'Seu código para ' + finalidade + ' é:\n\n' + code + '\n\nO código expira em ' + PORTAL_CONFIG.CODE_TTL_MINUTES + ' minutos e pode ser usado uma única vez. Se não solicitou esta mensagem, ignore-a.',
    name: PORTAL_CONFIG.APP_NAME
  });
}

function localizarCodigoPortal_(sheet, email, purpose) {
  const last = sheet.getLastRow();
  if (last < 2) throw new Error('Código inválido ou expirado.');
  const rows = sheet.getRange(2, 1, last - 1, 10).getValues();
  for (let i = rows.length - 1; i >= 0; i--) {
    if (rows[i][0] === email && rows[i][1] === purpose && !rows[i][6]) return i + 2;
  }
  throw new Error('Código inválido ou expirado.');
}

function validarCodigoPortal_(sheet, row, email, purpose, code) {
  const r = sheet.getRange(row, 1, 1, 10).getValues()[0];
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

/**
 * Migração única: estende somente sessões ainda válidas no momento da implantação.
 * A nova validade é limitada a seis meses da criação da sessão e ao vencimento
 * mais distante entre os dispositivos ainda autorizados para aquele e-mail.
 * Sessões expiradas/revogadas e dispositivos vencidos/revogados não são reativados.
 */
function migrarSessoesAtivasParaSeisMeses_() {
  const props = PropertiesService.getScriptProperties();
  const migrationKey = 'PORTAL_SESSIONS_SIX_MONTHS_MIGRATED_V1';
  if (props.getProperty(migrationKey) === '1') return;

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (props.getProperty(migrationKey) === '1') return;

    const ss = obterPlanilhaPortal_();
    const sessions = ss.getSheetByName('Sessões');
    const devices = ss.getSheetByName('Dispositivos');
    if (!sessions || !devices) throw new Error('Abas de sessões ou dispositivos não encontradas.');

    const now = new Date();
    const sessionLast = sessions.getLastRow();
    const deviceLast = devices.getLastRow();
    if (sessionLast < 2 || deviceLast < 2) {
      props.setProperty(migrationKey, '1');
      return;
    }

    const deviceRows = devices.getRange(2, 1, deviceLast - 1, 8).getValues();
    const maxDeviceExpiryByEmail = {};
    deviceRows.forEach(r => {
      const email = normalizarEmailPortal_(r[0]);
      const revokedAt = r[5];
      const expiry = r[7] instanceof Date ? r[7] : calcularExpiracaoDispositivoPortal_(r[3]);
      if (!email || revokedAt || !(expiry instanceof Date) || expiry.getTime() <= now.getTime()) return;
      if (!maxDeviceExpiryByEmail[email] || expiry.getTime() > maxDeviceExpiryByEmail[email].getTime()) {
        maxDeviceExpiryByEmail[email] = expiry;
      }
    });

    const range = sessions.getRange(2, 1, sessionLast - 1, 5);
    const rows = range.getValues();
    let changed = false;
    rows.forEach(r => {
      const createdAt = r[2];
      const oldExpiry = r[3];
      const revokedAt = r[4];
      const email = normalizarEmailPortal_(r[1]);

      // Não ressuscita sessão vencida, revogada ou com datas inválidas.
      if (revokedAt || !(oldExpiry instanceof Date) || oldExpiry.getTime() <= now.getTime()) return;
      if (!(createdAt instanceof Date) || !email) return;

      const authorizedDeviceExpiry = maxDeviceExpiryByEmail[email];
      if (!(authorizedDeviceExpiry instanceof Date)) return;

      const sixMonthExpiry = calcularExpiracaoSessaoPortal_(createdAt);
      const newExpiry = sixMonthExpiry.getTime() < authorizedDeviceExpiry.getTime()
        ? sixMonthExpiry
        : authorizedDeviceExpiry;

      if (newExpiry.getTime() > oldExpiry.getTime()) {
        r[3] = newExpiry;
        changed = true;
      }
    });

    if (changed) {
      sessions.getRange(2, 1, rows.length, 5).setValues(rows);
      SpreadsheetApp.flush();
    }
    props.setProperty(migrationKey, '1');
  } finally {
    lock.releaseLock();
  }
}

function validarSessaoPortal_(token) {
  migrarSessoesAtivasParaSeisMeses_();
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
    return { id: String(users.getRange(userRow, 1).getValue() || ''), email: r[1], nome: String(users.getRange(userRow, 2).getValue() || '') };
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
