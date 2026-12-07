/**
 * Módulo Álbum — integrado ao Portal Lumen.
 *
 * Não cria autenticação própria. Toda operação protegida reutiliza
 * validarSessaoPortal_() e verifica a permissão ALBUM_ACESSAR.
 */

const ALBUM_PERMISSION_OPERATION = 'ALBUM_ACESSAR';

/**
 * Verificação usada pela página inicial para decidir se apresenta
 * o acesso ao Álbum. A mesma regra é repetida em cada operação protegida.
 */
function albumVerificarAcesso(token) {
  const user = validarSessaoPortal_(token);
  if (!user) return { autenticado: false, autorizado: false };

  const admin = albumEhAdministrador_(user.email);
  const autorizado = admin || albumTemPermissao_(user.email);

  return {
    autenticado: true,
    autorizado: autorizado,
    administrador: admin,
    mensagem: autorizado
      ? 'Seu acesso ao Álbum está liberado.'
      : 'Seu cadastro no Portal está ativo, mas o acesso ao Álbum ainda não foi autorizado.'
  };
}

/** Ponto de entrada protegido para a interface do Álbum. */
function albumObterInicio(token) {
  const user = albumExigirAcesso_(token);
  return {
    ok: true,
    usuario: { nome: user.nome },
    administrador: albumEhAdministrador_(user.email),
    mensagem: 'Acesso autorizado. Bem-vindo ao Álbum.'
  };
}

/**
 * Lista participantes ativos e o estado da permissão.
 * Somente a administração pode consultar esta relação.
 */
function albumAdminListarAcessos(token) {
  validarAdministradorPortal_(token);

  const ss = obterPlanilhaPortal_();
  const users = ss.getSheetByName('Usuários');
  const last = users.getLastRow();
  if (last < 2) return [];

  return users.getRange(2, 1, last - 1, 11).getValues()
    .filter(function(row) {
      return String(row[4] || '') === 'Ativo' &&
        (!(row[9] instanceof Date) || row[9].getTime() > Date.now());
    })
    .map(function(row) {
      const email = normalizarEmailPortal_(row[2]);
      const admin = albumEhAdministrador_(email);
      return {
        nome: String(row[1] || ''),
        email: email,
        autorizado: admin || albumTemPermissao_(email),
        administrador: admin
      };
    })
    .sort(function(a, b) {
      return a.nome.localeCompare(b.nome, 'pt-BR');
    });
}

/** Concede ou revoga ALBUM_ACESSAR; cada alteração fica registrada. */
function albumAdminDefinirAcesso(token, emailInformado, permitido) {
  const admin = validarAdministradorPortal_(token);
  const email = normalizarEmailPortal_(emailInformado);
  if (!emailValidoPortal_(email)) throw new Error('Informe um e-mail válido.');

  const ss = obterPlanilhaPortal_();
  const users = ss.getSheetByName('Usuários');
  const userRow = localizarLinhaEmailPortal_(users, email);
  if (!userRow || !usuarioAtivoPortal_(users, userRow)) {
    throw new Error('O e-mail não corresponde a um participante ativo do Portal.');
  }

  const isAllowed = permitido === true || String(permitido).toLowerCase() === 'true';
  if (albumEhAdministrador_(email) && !isAllowed) {
    throw new Error('O administrador principal mantém acesso administrativo ao Álbum.');
  }

  ss.getSheetByName('Permissões').appendRow([
    email,
    ALBUM_PERMISSION_OPERATION,
    isAllowed,
    admin.email,
    new Date(),
    '',
    isAllowed ? 'Acesso ao Álbum autorizado.' : 'Acesso ao Álbum revogado.'
  ]);

  registrarHistoricoPortal_(
    ss,
    admin.email,
    isAllowed ? 'ÁLBUM — ACESSO CONCEDIDO' : 'ÁLBUM — ACESSO REVOGADO',
    email,
    'Operação: ' + ALBUM_PERMISSION_OPERATION
  );

  return {
    ok: true,
    email: email,
    autorizado: isAllowed,
    mensagem: isAllowed
      ? 'Acesso ao Álbum concedido para ' + email + '.'
      : 'Acesso ao Álbum revogado para ' + email + '.'
  };
}

/** Validação obrigatória a ser chamada por todas as funções de dados do Álbum. */
function albumExigirAcesso_(token) {
  const user = validarSessaoPortal_(token);
  if (!user) throw new Error('Sua sessão do Portal expirou. Entre novamente.');

  if (!albumEhAdministrador_(user.email) && !albumTemPermissao_(user.email)) {
    throw new Error('Acesso ao Álbum não autorizado para esta conta.');
  }
  return user;
}

function albumEhAdministrador_(email) {
  const configured = normalizarEmailPortal_(
    PropertiesService.getScriptProperties().getProperty(PORTAL_CONFIG.ADMIN_PROPERTY)
  );
  return !!configured && normalizarEmailPortal_(email) === configured;
}

/**
 * A última linha correspondente à pessoa/operação prevalece.
 * A ausência de registro significa acesso negado.
 */
function albumTemPermissao_(email) {
  const sheet = obterPlanilhaPortal_().getSheetByName('Permissões');
  const last = sheet.getLastRow();
  if (last < 2) return false;

  const target = normalizarEmailPortal_(email);
  const rows = sheet.getRange(2, 1, last - 1, 7).getValues();

  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i];
    if (
      normalizarEmailPortal_(row[0]) !== target ||
      String(row[1] || '').trim() !== ALBUM_PERMISSION_OPERATION
    ) continue;

    const expiration = row[5];
    if (expiration instanceof Date && expiration.getTime() <= Date.now()) return false;

    const value = row[2];
    return value === true ||
      ['true', 'sim', 'permitido', '1'].indexOf(String(value).trim().toLowerCase()) !== -1;
  }
  return false;
}


/* -------------------------------------------------------------------------
 * Catálogo publicado pelo M9
 *
 * O PNG é a reprodução visual canônica: é a captura final produzida pelo
 * próprio M9. O JSON e as imagens-fonte também são arquivados no Drive para
 * preservar o projeto editável e permitir futuras migrações.
 * ---------------------------------------------------------------------- */

const ALBUM_CATALOG_HEADERS = [
  'ID', 'Versão', 'Deck', 'Nome', 'Número', 'Título',
  'Explicação', 'Breve descrição', 'Largura (cm)', 'Resolução (DPI)',
  'PNG Drive ID', 'Projeto Drive ID', 'Ilustração Drive ID',
  'Moldura Drive ID', 'Pasta Drive ID', 'Estado',
  'Publicado por', 'Publicado em'
];

const ALBUM_DRIVE_FOLDER_PROPERTY = 'ALBUM_DRIVE_FOLDER_ID';

/** Importa um pacote ZIP individual exportado pelo botão próprio do M9. */
function albumAdminImportarFigurinha(token, payload) {
  const admin = validarAdministradorPortal_(token);
  if (!payload || typeof payload !== 'object') throw new Error('Pacote de publicação vazio.');

  const projectJson = String(payload.projectJson || '');
  const pngDataUrl = String(payload.pngDataUrl || '');
  if (!projectJson || !pngDataUrl) throw new Error('O pacote precisa conter projeto.json e figurinha.png.');

  const totalChars = projectJson.length + pngDataUrl.length +
    String(payload.illustrationDataUrl || '').length +
    String(payload.frameDataUrl || '').length;
  if (totalChars > 40 * 1024 * 1024) {
    throw new Error('O pacote excede o limite de envio de 40 MB. Exporte somente uma figurinha ou reduza o tamanho das imagens originais.');
  }

  let project;
  try { project = JSON.parse(projectJson); }
  catch (error) { throw new Error('O projeto JSON está inválido.'); }

  if (!project || project.format !== 'BMM-card-layout' ||
      !project.backup || project.backup.formato !== 'BMM-card-backup') {
    throw new Error('O arquivo não corresponde a um backup de figurinha produzido pelo M9.');
  }

  const backup = project.backup;
  const id = String(backup.id || '').trim();
  const cardName = String(backup.nome || project.name || '').trim();
  const deckName = String(backup.deck || payload.deck || '').trim();
  const number = String(project.fields && project.fields.number || '').trim();
  const title = String(project.fields && project.fields.title || cardName).trim();
  if (!/^[a-zA-Z0-9_-]{1,140}$/.test(id)) throw new Error('O identificador da figurinha é inválido.');
  if (!cardName || !deckName) throw new Error('O pacote não informa o nome da figurinha e do deck.');

  const widthCm = Number(backup.dimensao_exportada_cm && backup.dimensao_exportada_cm.largura || project.cardSize);
  const dpi = Number(backup.resolucao_png_dpi || 600);
  if (![6.3, 7.5, 8, 9].includes(widthCm) || dpi !== 600) {
    throw new Error('Dimensão ou resolução incompatível. Exporte novamente pelo M9 atualizado (600 DPI).');
  }

  const pngBlob = albumDataUrlParaBlob_(pngDataUrl, 'image/png', 'figurinha.png');
  if (pngBlob.getContentType() !== 'image/png') throw new Error('A imagem final não está em formato PNG.');

  const catalog = albumObterAbaCatalogo_();
  const rows = catalog.getLastRow() > 1
    ? catalog.getRange(2, 1, catalog.getLastRow() - 1, ALBUM_CATALOG_HEADERS.length).getValues()
    : [];
  let catalogRow = 0;
  let version = 1;
  for (let i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][0]) === id) {
      catalogRow = i + 2;
      version = Math.max(1, Number(rows[i][1] || 0) + 1);
      break;
    }
  }

  const root = albumObterPastaRaizDrive_();
  const cardsFolder = albumObterOuCriarPasta_(root, 'figurinhas');
  const cardFolder = albumObterOuCriarPasta_(cardsFolder, id);
  const versionFolder = cardFolder.createFolder('v' + version + '-' + Date.now());

  const pngFile = versionFolder.createFile(pngBlob);
  pngFile.setName('figurinha.png');

  const projectBlob = Utilities.newBlob(projectJson, 'application/json', 'projeto.json');
  const projectFile = versionFolder.createFile(projectBlob);
  let illustrationFile = null;
  let frameFile = null;

  if (payload.illustrationDataUrl) {
    illustrationFile = versionFolder.createFile(
      albumDataUrlParaBlob_(payload.illustrationDataUrl, 'image/png', 'ilustracao')
    );
    illustrationFile.setName('ilustracao.' + albumExtensaoMime_(illustrationFile.getBlob().getContentType()));
  }
  if (payload.frameDataUrl) {
    frameFile = versionFolder.createFile(
      albumDataUrlParaBlob_(payload.frameDataUrl, 'image/png', 'moldura')
    );
    frameFile.setName('moldura.' + albumExtensaoMime_(frameFile.getBlob().getContentType()));
  }

  const values = [
    id, version, deckName, cardName, number, title,
    String(project.fields && project.fields.description || ''),
    String(project.fields && project.fields.briefDescription || ''),
    widthCm, dpi, pngFile.getId(), projectFile.getId(),
    illustrationFile ? illustrationFile.getId() : '',
    frameFile ? frameFile.getId() : '',
    versionFolder.getId(), 'Ativa', admin.email, new Date()
  ];
  if (catalogRow) catalog.getRange(catalogRow, 1, 1, values.length).setValues([values]);
  else catalog.appendRow(values);

  registrarHistoricoPortal_(
    obterPlanilhaPortal_(), admin.email, 'ÁLBUM — FIGURINHA PUBLICADA',
    id, 'Deck: ' + deckName + '; figurinha: ' + cardName + '; versão: ' + version
  );

  return {
    ok: true, id: id, versao: version, nome: cardName, titulo: title,
    mensagem: 'Figurinha “' + title + '” publicada no Álbum (versão ' + version + ').'
  };
}

/** Lista apenas metadados; as imagens são carregadas individualmente quando abertas. */
function albumListarFigurinhas(token) {
  albumExigirAcesso_(token);
  const sheet = albumObterAbaCatalogo_();
  const last = sheet.getLastRow();
  if (last < 2) return [];
  return sheet.getRange(2, 1, last - 1, ALBUM_CATALOG_HEADERS.length).getValues()
    .filter(function(row) { return String(row[15] || '') === 'Ativa'; })
    .map(function(row) {
      return {
        id: String(row[0]), versao: Number(row[1] || 1),
        deck: String(row[2] || ''), nome: String(row[3] || ''),
        numero: String(row[4] || ''), titulo: String(row[5] || ''),
        explicacao: String(row[6] || ''), breveDescricao: String(row[7] || ''),
        larguraCm: Number(row[8] || 7.5), resolucaoDpi: Number(row[9] || 600)
      };
    })
    .sort(function(a, b) {
      return String(a.numero).localeCompare(String(b.numero), 'pt-BR', {numeric:true}) ||
        a.titulo.localeCompare(b.titulo, 'pt-BR');
    });
}

/** Recupera a imagem final original do M9, sem redesenhá-la ou reinterpretá-la. */
function albumObterImagem(token, idInformado) {
  albumExigirAcesso_(token);
  const id = String(idInformado || '').trim();
  if (!id) throw new Error('Figurinha não identificada.');
  const sheet = albumObterAbaCatalogo_();
  const last = sheet.getLastRow();
  if (last < 2) throw new Error('A figurinha não foi encontrada.');
  const rows = sheet.getRange(2, 1, last - 1, ALBUM_CATALOG_HEADERS.length).getValues();
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i];
    if (String(row[0]) !== id || String(row[15]) !== 'Ativa') continue;
    const file = DriveApp.getFileById(String(row[10]));
    const blob = file.getBlob();
    return {
      id: id, nome: String(row[3] || ''), titulo: String(row[5] || ''),
      larguraCm: Number(row[8] || 7.5),
      mimeType: blob.getContentType() || 'image/png',
      dataUrl: 'data:' + (blob.getContentType() || 'image/png') +
        ';base64,' + Utilities.base64Encode(blob.getBytes())
    };
  }
  throw new Error('A figurinha não foi encontrada ou não está ativa.');
}

function albumObterAbaCatalogo_() {
  const ss = obterPlanilhaPortal_();
  let sheet = ss.getSheetByName('Álbum');
  if (!sheet) sheet = ss.insertSheet('Álbum');
  const current = sheet.getLastColumn()
    ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0] : [];
  ALBUM_CATALOG_HEADERS.forEach(function(header, i) {
    if (current[i] !== header) sheet.getRange(1, i + 1).setValue(header);
  });
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, ALBUM_CATALOG_HEADERS.length)
    .setFontWeight('bold').setBackground('#e9e2c9');
  return sheet;
}

/** Executar uma vez no editor Apps Script após sincronizar esta versão.
 * Cria a aba de catálogo e a pasta privada do Drive, solicitando as permissões necessárias.
 */
function albumPrepararArmazenamento_() {
  const sheet = albumObterAbaCatalogo_();
  const folder = albumObterPastaRaizDrive_();
  return {
    preparado: true,
    aba: sheet.getName(),
    pastaDrive: folder.getName(),
    pastaUrl: folder.getUrl()
  };
}

function albumObterPastaRaizDrive_() {
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty(ALBUM_DRIVE_FOLDER_PROPERTY);
  if (savedId) {
    try { return DriveApp.getFolderById(savedId); }
    catch (error) { props.deleteProperty(ALBUM_DRIVE_FOLDER_PROPERTY); }
  }
  const folder = DriveApp.createFolder('Portal Lumen — Álbum');
  props.setProperty(ALBUM_DRIVE_FOLDER_PROPERTY, folder.getId());
  return folder;
}

function albumObterOuCriarPasta_(parent, name) {
  const found = parent.getFoldersByName(name);
  return found.hasNext() ? found.next() : parent.createFolder(name);
}

function albumDataUrlParaBlob_(dataUrl, defaultMime, filename) {
  const match = /^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/i.exec(String(dataUrl || '').trim());
  if (!match) throw new Error('Um dos arquivos do pacote possui codificação inválida.');
  const mime = match[1].toLowerCase();
  if (mime !== defaultMime && mime.indexOf('image/') !== 0) {
    throw new Error('Tipo de arquivo não permitido no pacote.');
  }
  return Utilities.newBlob(Utilities.base64Decode(match[2]), mime, filename);
}

function albumExtensaoMime_(mime) {
  return ({
    'image/png':'png', 'image/jpeg':'jpg', 'image/webp':'webp',
    'image/gif':'gif', 'image/avif':'avif', 'image/svg+xml':'svg'
  })[String(mime || '').toLowerCase()] || 'img';
}
