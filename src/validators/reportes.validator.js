const { z } = require('zod');
const { FORMATOS_REPORTE } = require('../utils/constantes');
const { idMongo } = require('./comunes.validator');

const esquemaSolicitudReporte = z.object({
  formato: z.enum(FORMATOS_REPORTE, { error: `El formato debe ser uno de: ${FORMATOS_REPORTE.join(', ')}` }).default('pdf'),
  organizadorId: idMongo.optional(),
});

module.exports = { esquemaSolicitudReporte };
