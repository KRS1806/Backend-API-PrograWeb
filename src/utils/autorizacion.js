const { ROLES } = require('./constantes');
const { errorProhibido } = require('./errorApi');

// Por defecto solo el dueño puede actuar sobre su recurso, el administrador incluido
const asegurarPropietario = (usuario, propietarioId, { permitirAdministrador = false } = {}) => {
  const esPropietario = String(propietarioId) === String(usuario.id);
  const esAdministradorAutorizado = permitirAdministrador && usuario.rol === ROLES.ADMINISTRADOR;

  if (!esPropietario && !esAdministradorAutorizado) throw errorProhibido();
};

module.exports = { asegurarPropietario };
