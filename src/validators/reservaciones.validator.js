const { z } = require('zod');
const { ESTADOS_RESERVACION } = require('../utils/constantes');
const { esquemaPaginacion } = require('../utils/paginacion');
const { idMongo } = require('./comunes.validator');

const esquemaCrearReservacion = z.object({ evento: idMongo });

const esquemaListarReservaciones = z
  .object({
    status: z.enum(Object.values(ESTADOS_RESERVACION), { error: 'El estado no es válido' }).optional(),
    ...esquemaPaginacion,
  })
  .transform(({ status, page, limit }) => ({ estado: status, pagina: page, limite: limit }));

const esquemaListarTodasLasReservaciones = z
  .object({
    status: z.enum(Object.values(ESTADOS_RESERVACION), { error: 'El estado no es válido' }).optional(),
    event: idMongo.optional(),
    user: idMongo.optional(),
    ...esquemaPaginacion,
  })
  .transform(({ status, event, user, page, limit }) => ({
    estado: status,
    evento: event,
    usuario: user,
    pagina: page,
    limite: limit,
  }));

module.exports = { esquemaCrearReservacion, esquemaListarReservaciones, esquemaListarTodasLasReservaciones };
