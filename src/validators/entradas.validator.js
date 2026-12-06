const { z } = require('zod');
const { ESTADOS_ENTRADA } = require('../utils/constantes');
const { esquemaPaginacion } = require('../utils/paginacion');

const esquemaListarEntradas = z
  .object({
    status: z.enum(Object.values(ESTADOS_ENTRADA), { error: 'El estado no es válido' }).optional(),
    ...esquemaPaginacion,
  })
  .transform(({ status, page, limit }) => ({ estado: status, pagina: page, limite: limit }));

const esquemaValidarEntrada = z.object({
  codigo: z
    .string({ error: 'El contenido del código QR es obligatorio' })
    .trim()
    .min(1, 'El contenido del código QR es obligatorio')
    .max(200, 'El contenido del código QR no es válido'),
});

module.exports = { esquemaListarEntradas, esquemaValidarEntrada };
