const { entorno } = require('../config/entorno');

const MENSAJE_ERROR_INTERNO = 'Ocurrió un error inesperado. Intenta de nuevo más tarde';

const manejadorErrores = (error, req, res, next) => {
  if (res.headersSent) return next(error);

  if (error.esErrorApi) {
    return res.status(error.estado).json({
      exito: false,
      error: { codigo: error.codigo, mensaje: error.message, detalles: error.detalles },
    });
  }

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      exito: false,
      error: { codigo: 'JSON_INVALIDO', mensaje: 'El cuerpo de la petición no es un JSON válido' },
    });
  }

  if (!entorno.esProduccion) console.error(error);

  return res.status(500).json({
    exito: false,
    error: { codigo: 'ERROR_INTERNO', mensaje: MENSAJE_ERROR_INTERNO },
  });
};

module.exports = manejadorErrores;
