const { z } = require('zod');
const { errorSolicitudInvalida } = require('../utils/errorApi');

z.config(z.locales.es());

const ORIGENES_VALIDABLES = ['params', 'query', 'body'];

const describirIncidencia = (origen, incidencia) => ({
  origen,
  campo: incidencia.path.join('.'),
  mensaje: incidencia.message,
});

const validar = (esquemas) => (req, res, next) => {
  const detalles = [];
  const datosValidados = {};

  ORIGENES_VALIDABLES.filter((origen) => esquemas[origen]).forEach((origen) => {
    const resultado = esquemas[origen].safeParse(req[origen]);
    if (resultado.success) {
      datosValidados[origen] = resultado.data;
    } else {
      detalles.push(...resultado.error.issues.map((incidencia) => describirIncidencia(origen, incidencia)));
    }
  });

  if (detalles.length > 0) {
    return next(errorSolicitudInvalida('Los datos enviados no son válidos', detalles));
  }

  req.datosValidados = datosValidados;
  return next();
};

module.exports = validar;
