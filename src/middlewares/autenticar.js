const { ESTADOS_USUARIO } = require('../utils/constantes');
const { errorNoAutenticado, errorProhibido } = require('../utils/errorApi');
const { verificarTokenAcceso } = require('../utils/tokens');
const usuarioRepository = require('../repositories/usuario.repository');

const PREFIJO_BEARER = 'Bearer ';

// El rol y el estado se leen de la base de datos y no del token: así un cambio de rol
// o una suspensión se aplican de inmediato y no hasta que expire el token de acceso
const autenticar = async (req, res, next) => {
  const encabezado = req.headers.authorization;
  if (!encabezado?.startsWith(PREFIJO_BEARER)) return next(errorNoAutenticado());

  const { sub } = verificarTokenAcceso(encabezado.slice(PREFIJO_BEARER.length));
  const usuario = await usuarioRepository.buscarAutorizacionPorId(sub);

  if (!usuario) return next(errorNoAutenticado());
  if (usuario.estado !== ESTADOS_USUARIO.ACTIVO) {
    return next(errorProhibido('Tu cuenta está suspendida. Contacta al administrador'));
  }

  req.usuario = { id: String(usuario._id), rol: usuario.rol };
  return next();
};

module.exports = autenticar;
