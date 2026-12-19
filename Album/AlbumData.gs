/**
 * Álbum — camada de dados compartilhada (Sheets + Drive).
 *
 * Esta camada substitui o catálogo de PNGs como fonte de verdade.
 * O renderizador compartilhado do M9 será conectado à interface do Álbum
 * na etapa seguinte. Não apagar ainda os endpoints legados usados pela UI atual.
 */

const ALBUM_DATA_MODEL_HEADERS = [
  'ID','Nome','Número','Pasta do Drive ID','Imagem','Moldura GitHub',
  'Título','Explicação','Breve descrição','Canto esquerdo','Canto direito',
  'Dimensão (cm)','Cor de fundo','Ajuste automático','Layout JSON',
  'Estado','Atualizado por','Atualizado em'
];

const ALBUM_DATA_ACHIEVEMENT_HEADERS = [
  'ID do usuário','ID da figurinha','Nome','Data','Conquistada em','Estado'
];

const ALBUM_DATA_FIXED_FIELDS = [
  'number','title','description','briefDescription','cornerLeft','cornerRight'
];

// Pasta oficial que contém as ilustrações-base do Álbum Lumen.
const ALBUM_DATA_DRIVE_FOLDER_ID = '1_S8HHTdi5WZ3UDOX1WCXlU9WiNqv0tv3';

/** Retorna a aba de modelos e confirma seu cabeçalho. */
function albumDataObterAbaFigurinhas_() {
  const ss = obterPlanilhaPortal_();
  let sheet = ss.getSheetByName('Figurinhas');
  if (!sheet) sheet = ss.insertSheet('Figurinhas');
  albumDataGarantirCabecalho_(sheet, ALBUM_DATA_MODEL_HEADERS);
  return sheet;
}

/** Retorna a aba de conquistas e confirma seu cabeçalho. */
function albumDataObterAbaConquistas_() {
  const ss = obterPlanilhaPortal_();
  let sheet = ss.getSheetByName('Conquistas');
  if (!sheet) sheet = ss.insertSheet('Conquistas');
  albumDataGarantirCabecalho_(sheet, ALBUM_DATA_ACHIEVEMENT_HEADERS);
  return sheet;
}

function albumDataGarantirCabecalho_(sheet, headers) {
  const current = sheet.getLastColumn()
    ? sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), headers.length)).getValues()[0]
    : [];
  headers.forEach(function(header, index) {
    if (current[index] !== header) sheet.getRange(1, index + 1).setValue(header);
  });
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, headers.length)
    .setFontWeight('bold').setBackground('#e9e2c9');
}

/**
 * Publica/atualiza modelos recebidos no pacote leve do M9.
 * Não recebe nem modifica a aba Conquistas.
 *
 * payload = {
 *   formato: 'BMM-album-publication',
 *   versao: 1,
 *   figurinhas: [{
 *     id, nome, fields, cardSize, artBg, autoArtBg,
 *     driveFolderId, imageFileName, frameUrl, boxes
 *   }]
 * }
 */
function albumDataAdminPublicarModelos(token, payload) {
  const admin = validarAdministradorPortal_(token);
  if (!payload || payload.formato !== 'BMM-album-publication' ||
      Number(payload.versao) !== 1 || !Array.isArray(payload.figurinhas) ||
      !payload.figurinhas.length) {
    throw new Error('Pacote de publicação do M9 inválido ou vazio.');
  }
  if (payload.figurinhas.length > 200) {
    throw new Error('Publique no máximo 200 modelos por pacote.');
  }

  const sheet = albumDataObterAbaFigurinhas_();
  const last = sheet.getLastRow();
  const rows = last > 1
    ? sheet.getRange(2, 1, last - 1, ALBUM_DATA_MODEL_HEADERS.length).getValues()
    : [];
  const rowById = {};
  rows.forEach(function(row, index) {
    const id = String(row[0] || '').trim();
    if (id) rowById[id] = index + 2;
  });

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const now = new Date();
    const published = [];
    payload.figurinhas.forEach(function(model) {
      const id = String(model && model.id || '').trim();
      const name = String(model && model.nome || '').trim();
      const folderId = ALBUM_DATA_DRIVE_FOLDER_ID;
      const imageName = String(model && model.imageFileName || '').trim();
      const fields = model && model.fields && typeof model.fields === 'object'
        ? model.fields : {};
      const frameUrl = String(model && model.frameUrl || '').trim();
      const cardSize = Number(model && model.cardSize || 7.5);
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) {
        throw new Error('ID de figurinha inválido: ' + id);
      }
      if (!name || !imageName || imageName.indexOf('/') !== -1 ||
          imageName.indexOf(String.fromCharCode(92)) !== -1) {
        throw new Error('O modelo ' + id + ' precisa de nome, pasta do Drive e nome de arquivo de imagem.');
      }
      if (![6.3, 7.5, 8, 9].includes(cardSize)) {
        throw new Error('Dimensão inválida no modelo ' + id + '.');
      }
      if (frameUrl && !(frameUrl.indexOf('https://raw.githubusercontent.com/') === 0 || frameUrl.indexOf('https://github.com/') === 0)) {
        throw new Error('A moldura do modelo ' + id + ' precisa apontar para um recurso do GitHub.');
      }

      // Confirma que a imagem-base já está na pasta indicada no Drive.
      const folder = DriveApp.getFolderById(folderId);
      const imageFiles = folder.getFilesByName(imageName);
      if (!imageFiles.hasNext()) {
        throw new Error('A imagem ' + imageName + ' não foi encontrada na pasta do Drive do modelo ' + id + '.');
      }

      let number = String(fields.number || '').trim();
      if (/^\d{1,2}$/.test(number)) number = number.padStart(2, '0');
      const values = [
        id, name, number, folderId, imageName, frameUrl,
        String(fields.title || ''), String(fields.description || ''),
        String(fields.briefDescription || ''), String(fields.cornerLeft || ''),
        String(fields.cornerRight || ''), cardSize,
        String(model.artBg || '#30213f'), model.autoArtBg !== false,
        JSON.stringify(model.boxes || {}), 'Ativo', admin.email, now
      ];
      const targetRow = rowById[id];
      if (targetRow) {
        sheet.getRange(targetRow, 1, 1, values.length).setValues([values]);
      } else {
        sheet.appendRow(values);
        rowById[id] = sheet.getLastRow();
      }
      published.push(id);
    });
    SpreadsheetApp.flush();
    registrarHistoricoPortal_(
      obterPlanilhaPortal_(), admin.email, 'ÁLBUM — MODELOS PUBLICADOS',
      published.join(', '), 'Modelos atualizados pelo pacote leve do M9.'
    );
    return {
      ok: true,
      ids: published,
      mensagem: published.length + ' modelo(s) publicado(s)/atualizado(s). As conquistas existentes foram preservadas.'
    };
  } finally {
    lock.releaseLock();
  }
}

/** Lista modelos e informa se o usuário atual já conquistou cada um. */
function albumDataListarFigurinhas(token) {
  const user = albumExigirAcesso_(token);
  const models = albumDataLerModelos_();
  const achievements = albumDataLerConquistasDoUsuario_(user.id);
  return models.filter(function(model) {
    return model.estado !== 'Inativo';
  }).map(function(model) {
    return {
      id: model.id,
      nome: model.nome,
      numero: model.fields.number,
      titulo: model.fields.title,
      explicacao: model.fields.description,
      breveDescricao: model.fields.briefDescription,
      conquistada: !!achievements[model.id]
    };
  });
}

/** Retorna dados do modelo, personalização e ilustração-base para o renderizador. */
function albumDataObterFigurinha(token, figurinhaId) {
  const user = albumExigirAcesso_(token);
  const id = String(figurinhaId || '').trim();
  const model = albumDataLerModelos_().find(function(item) { return item.id === id; });
  if (!model || model.estado === 'Inativo') throw new Error('Figurinha não encontrada.');
  const achievement = albumDataLerConquistasDoUsuario_(user.id)[id] || null;

  const folder = DriveApp.getFolderById(model.driveFolderId);
  const files = folder.getFilesByName(model.imageFileName);
  if (!files.hasNext()) throw new Error('A imagem-base desta figurinha não foi encontrada no Drive.');
  const file = files.next();
  const blob = file.getBlob();
  const mime = blob.getContentType() || 'image/png';
  const imageDataUrl = 'data:' + mime + ';base64,' + Utilities.base64Encode(blob.getBytes());

  return {
    id: model.id,
    nome: model.nome,
    fields: model.fields,
    cardSize: model.cardSize,
    artBg: model.artBg,
    autoArtBg: model.autoArtBg,
    boxes: model.boxes,
    imageDataUrl: imageDataUrl,
    frameUrl: model.frameUrl,
    conquistada: !!achievement,
    personalizacao: achievement ? {
      nome: achievement.nome,
      data: achievement.data
    } : { nome: '', data: '' }
  };
}


/** Lista usuários ativos para atribuição administrativa de conquistas. */
function albumDataAdminListarUsuarios(token) {
  validarAdministradorPortal_(token);
  const sheet = obterPlanilhaPortal_().getSheetByName('Usuários');
  if (!sheet || sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, 11).getValues()
    .filter(function(row) { return String(row[4] || '') === 'Ativo'; })
    .map(function(row) {
      return { id: String(row[0] || ''), nome: String(row[1] || ''),
        email: normalizarEmailPortal_(row[2]) };
    }).filter(function(user) { return !!user.id; })
    .sort(function(a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
}

/** Cadastro/atualização administrativa de conquista, sem alterar o modelo. */
function albumDataAdminDefinirConquista(token, userId, figurinhaId, nome, data, estado) {
  const admin = validarAdministradorPortal_(token);
  const uid = String(userId || '').trim();
  const fid = String(figurinhaId || '').trim();
  if (!uid || !fid) throw new Error('Informe o usuário e a figurinha.');
  const childName = String(nome || '').trim();
  const achievementDate = String(data || '').trim();
  const statusValue = String(estado || 'Conquistada').trim();
  if (statusValue !== 'Conquistada' && statusValue !== 'Revogada') throw new Error('Estado de conquista inválido.');
  if (statusValue === 'Conquistada' && (!childName || !/^\d{4}-\d{2}-\d{2}$/.test(achievementDate))) {
    throw new Error('Informe o nome e uma data válida para a conquista.');
  }
  const ss = obterPlanilhaPortal_();
  const users = ss.getSheetByName('Usuários');
  const userRows = users.getLastRow() > 1
    ? users.getRange(2, 1, users.getLastRow() - 1, 11).getValues() : [];
  if (!userRows.some(function(row) { return String(row[0]) === uid && String(row[4]) === 'Ativo'; })) {
    throw new Error('O ID informado não corresponde a um usuário ativo do Portal.');
  }
  if (!albumDataLerModelos_().some(function(model) { return model.id === fid; })) {
    throw new Error('A figurinha informada não está publicada.');
  }
  const sheet = albumDataObterAbaConquistas_();
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
  const last = sheet.getLastRow();
  const rows = last > 1
    ? sheet.getRange(2, 1, last - 1, ALBUM_DATA_ACHIEVEMENT_HEADERS.length).getValues()
    : [];
  const rowIndex = rows.findIndex(function(row) {
    return String(row[0]) === uid && String(row[1]) === fid;
  });
  const status = statusValue;
  const values = [uid, fid, childName, achievementDate,
    new Date(), status];
  if (rowIndex >= 0) sheet.getRange(rowIndex + 2, 1, 1, values.length).setValues([values]);
  else sheet.appendRow(values);
  registrarHistoricoPortal_(ss, admin.email, 'ÁLBUM — CONQUISTA ATUALIZADA',
    uid + ' / ' + fid, 'Estado: ' + status);
  return { ok: true, mensagem: status === 'Conquistada' ? 'Conquista registrada/atualizada.' : 'Conquista revogada.' };
  } finally { lock.releaseLock(); }
}

function albumDataLerModelos_() {
  const sheet = albumDataObterAbaFigurinhas_();
  const last = sheet.getLastRow();
  if (last < 2) return [];
  return sheet.getRange(2, 1, last - 1, ALBUM_DATA_MODEL_HEADERS.length)
    .getValues().map(function(row) {
      return {
        id: String(row[0] || ''),
        nome: String(row[1] || ''),
        driveFolderId: String(row[3] || ''),
        imageFileName: String(row[4] || ''),
        frameUrl: String(row[5] || ''),
        fields: {
          number: String(row[2] || ''),
          title: String(row[6] || ''),
          description: String(row[7] || ''),
          briefDescription: String(row[8] || ''),
          cornerLeft: String(row[9] || ''),
          cornerRight: String(row[10] || '')
        },
        cardSize: Number(row[11] || 7.5),
        artBg: String(row[12] || '#30213f'),
        autoArtBg: row[13] !== false,
        boxes: albumDataJsonSeguro_(row[14], {}),
        estado: String(row[15] || 'Ativo')
      };
    }).filter(function(model) { return !!model.id; });
}

function albumDataLerConquistasDoUsuario_(userId) {
  const sheet = albumDataObterAbaConquistas_();
  const last = sheet.getLastRow();
  const result = {};
  if (!userId || last < 2) return result;
  sheet.getRange(2, 1, last - 1, ALBUM_DATA_ACHIEVEMENT_HEADERS.length)
    .getValues().forEach(function(row) {
      if (String(row[0]) !== String(userId) || String(row[5] || '') !== 'Conquistada') return;
      result[String(row[1])] = { nome: String(row[2] || ''), data: String(row[3] || '') };
    });
  return result;
}

function albumDataJsonSeguro_(value, fallback) {
  try { return value ? JSON.parse(String(value)) : fallback; }
  catch (error) { return fallback; }
}


/**
 * Endpoints públicos e somente de leitura do Álbum provisório.
 * Não retornam IDs de usuários, e-mails, nem dados de outras abas.
 */
function albumPublicoListarNomes() {
  const sheet = albumDataObterAbaConquistas_();
  const last = sheet.getLastRow();
  if (last < 2) return [];
  const names = new Set();
  sheet.getRange(2, 1, last - 1, ALBUM_DATA_ACHIEVEMENT_HEADERS.length)
    .getValues().forEach(function(row) {
      const name = String(row[2] || '').trim();
      if (name && String(row[5] || '') === 'Conquistada') names.add(name);
    });
  return Array.from(names).sort(function(a, b) {
    return a.localeCompare(b, 'pt-BR');
  });
}

/** Catálogo público; sem nome, mostra todas as figurinhas como não personalizadas. */
function albumPublicoListarFigurinhas(nomeSelecionado) {
  const name = String(nomeSelecionado || '').trim();
  if (name.length > 120) throw new Error('Nome inválido.');
  const models = albumDataLerModelos_().filter(function(model) {
    return model.estado !== 'Inativo';
  });
  const earned = {};
  if (name) {
    const sheet = albumDataObterAbaConquistas_();
    const last = sheet.getLastRow();
    if (last >= 2) {
      sheet.getRange(2, 1, last - 1, ALBUM_DATA_ACHIEVEMENT_HEADERS.length)
        .getValues().forEach(function(row) {
          if (String(row[2] || '').trim() !== name ||
              String(row[5] || '') !== 'Conquistada') return;
          earned[String(row[1] || '')] = true;
        });
    }
  }
  return models.map(function(model) {
    return {
      id: model.id,
      nome: model.nome,
      numero: model.fields.number,
      titulo: model.fields.title,
      explicacao: model.fields.description,
      breveDescricao: model.fields.briefDescription,
      conquistada: !!earned[model.id]
    };
  });
}

/** Retorna apenas os dados públicos de um modelo e a conquista do nome escolhido. */
function albumPublicoObterFigurinha(figurinhaId, nomeSelecionado) {
  const id = String(figurinhaId || '').trim();
  const name = String(nomeSelecionado || '').trim();
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) throw new Error('Figurinha inválida.');
  if (name.length > 120) throw new Error('Nome inválido.');
  const model = albumDataLerModelos_().find(function(item) {
    return item.id === id && item.estado !== 'Inativo';
  });
  if (!model) throw new Error('Figurinha não encontrada.');

  let achievement = null;
  if (name) {
    const sheet = albumDataObterAbaConquistas_();
    const last = sheet.getLastRow();
    if (last >= 2) {
      const rows = sheet.getRange(2, 1, last - 1, ALBUM_DATA_ACHIEVEMENT_HEADERS.length).getValues();
      for (let i = rows.length - 1; i >= 0; i--) {
        const row = rows[i];
        if (String(row[1] || '') === id &&
            String(row[2] || '').trim() === name &&
            String(row[5] || '') === 'Conquistada') {
          achievement = { nome: name, data: String(row[3] || '') };
          break;
        }
      }
    }
  }

  const folder = DriveApp.getFolderById(model.driveFolderId);
  const files = folder.getFilesByName(model.imageFileName);
  if (!files.hasNext()) throw new Error('A imagem-base desta figurinha não foi encontrada no Drive.');
  const blob = files.next().getBlob();
  const mime = blob.getContentType() || 'image/png';
  return {
    id: model.id,
    nome: model.nome,
    fields: model.fields,
    cardSize: model.cardSize,
    artBg: model.artBg,
    autoArtBg: model.autoArtBg,
    boxes: model.boxes,
    imageDataUrl: 'data:' + mime + ';base64,' + Utilities.base64Encode(blob.getBytes()),
    frameUrl: model.frameUrl,
    conquistada: !!achievement,
    personalizacao: achievement ? { nome: achievement.nome, data: achievement.data } : { nome: '', data: '' }
  };
}
