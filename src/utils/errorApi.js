const crearErrorApi = ({ estado, codigo, mensaje, detalles }) => {
  const error = new Error(mensaje);
  error.esErrorApi = true;
  error.estado = estado;
  error.codigo = codigo;
  error.detalles = detalles;
  return error;
};

const errorSolicitudInvalida = (mensaje, detalles) =>
  crearErrorApi({ estado: 400, codigo: 'SOLICITUD_INVALIDA', mensaje, detalles });

const errorNoAutenticado = (mensaje = 'Debes iniciar sesión para continuar') =>
  crearErrorApi({ estado: 401, codigo: 'NO_AUTENTICADO', mensaje });

const errorProhibido = (mensaje = 'No tienes permisos para realizar esta acción') =>
  crearErrorApi({ estado: 403, codigo: 'PROHIBIDO', mensaje });

const errorNoEncontrado = (mensaje = 'El recurso solicitado no existe') =>
  crearErrorApi({ estado: 404, codigo: 'NO_ENCONTRADO', mensaje });

const errorConflicto = (mensaje, detalles) =>
  crearErrorApi({ estado: 409, codigo: 'CONFLICTO', mensaje, detalles });

const errorServicioNoDisponible = (mensaje = 'El servicio no está disponible, intenta de nuevo más tarde') =>
  crearErrorApi({ estado: 502, codigo: 'SERVICIO_NO_DISPONIBLE', mensaje });

module.exports = {
  crearErrorApi,
  errorSolicitudInvalida,
  errorNoAutenticado,
  errorProhibido,
  errorNoEncontrado,
  errorConflicto,
  errorServicioNoDisponible,
};
