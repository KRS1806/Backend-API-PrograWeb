const rateLimit = require('express-rate-limit');

const MINUTOS_15 = 15 * 60 * 1000;

const crearLimitador = ({ ventanaMs, maximo }) =>
  rateLimit({
    windowMs: ventanaMs,
    limit: maximo,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      exito: false,
      error: {
        codigo: 'DEMASIADAS_PETICIONES',
        mensaje: 'Has superado el límite de peticiones. Intenta de nuevo en unos minutos',
      },
    },
  });

const limitadorPeticiones = crearLimitador({ ventanaMs: MINUTOS_15, maximo: 300 });
const limitadorAutenticacion = crearLimitador({ ventanaMs: MINUTOS_15, maximo: 20 });

module.exports = { crearLimitador, limitadorPeticiones, limitadorAutenticacion };
