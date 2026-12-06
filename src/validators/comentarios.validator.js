const { z } = require('zod');
const { esquemaPaginacion } = require('../utils/paginacion');
const { idMongo } = require('./comunes.validator');

const calificacion = z
  .number({ error: 'La calificación debe ser un número' })
  .int('La calificación debe ser un número entero')
  .min(1, 'La calificación mínima es 1')
  .max(5, 'La calificación máxima es 5');

const texto = z.string({ error: 'El comentario debe ser texto' }).trim().max(1000, 'El comentario no puede superar los 1000 caracteres');

const esquemaCrearComentario = z.object({
  calificacion,
  texto: texto.optional(),
});

const esquemaEditarComentario = z
  .object({ calificacion: calificacion.optional(), texto: texto.optional() })
  .refine((datos) => Object.keys(datos).length > 0, 'Debes enviar al menos un campo para editar');

const esquemaListarComentarios = z.object({ ...esquemaPaginacion }).transform(({ page, limit }) => ({ pagina: page, limite: limit }));

const esquemaListarParaModeracion = z
  .object({ event: idMongo.optional(), user: idMongo.optional(), ...esquemaPaginacion })
  .transform(({ event, user, page, limit }) => ({ evento: event, usuario: user, pagina: page, limite: limit }));

module.exports = {
  esquemaCrearComentario,
  esquemaEditarComentario,
  esquemaListarComentarios,
  esquemaListarParaModeracion,
};
