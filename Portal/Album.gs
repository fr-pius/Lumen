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
