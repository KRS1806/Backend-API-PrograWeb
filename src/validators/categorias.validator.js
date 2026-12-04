const { z } = require('zod');

const nombre = z
  .string({ error: 'El nombre es obligatorio' })
  .trim()
  .min(2, 'El nombre debe tener al menos 2 caracteres')
  .max(60, 'El nombre no puede superar los 60 caracteres');

const descripcion = z.string().trim().max(300, 'La descripción no puede superar los 300 caracteres');

const esquemaCrearCategoria = z.object({ nombre, descripcion: descripcion.optional() });

const esquemaEditarCategoria = z
  .object({ nombre: nombre.optional(), descripcion: descripcion.optional() })
  .refine((datos) => Object.keys(datos).length > 0, 'Debes enviar al menos un campo para editar');

module.exports = { esquemaCrearCategoria, esquemaEditarCategoria };
