const { solicitarReporte } = require('../config/proveedorReportes');
const { ROLES } = require('../utils/constantes');
const { errorProhibido } = require('../utils/errorApi');
const almacenamientoService = require('./almacenamiento.service');

// El organizador solo puede pedir sus propios reportes; el administrador, los de cualquier organizador
const resolverOrganizador = (usuario, organizadorId) => {
  const objetivo = organizadorId ?? String(usuario.id);
  if (usuario.rol !== ROLES.ADMINISTRADOR && objetivo !== String(usuario.id)) throw errorProhibido();
  return objetivo;
};

const generarReporte = async ({ usuario, formato, organizadorId }) => {
  const { clave, eventos } = await solicitarReporte({
    organizadorId: resolverOrganizador(usuario, organizadorId),
    formato,
  });
  const lectura = await almacenamientoService.generarUrlLectura(clave, usuario);
  return { ...lectura, formato, eventos };
};

module.exports = { generarReporte };
