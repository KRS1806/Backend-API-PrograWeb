const { z } = require('zod');
const { EXTENSIONES_POR_TIPO_IMAGEN, CARPETAS_ALMACENAMIENTO } = require('../utils/constantes');

const TAMANO_MAXIMO_IMAGEN_BYTES = 5 * 1024 * 1024;

const esquemaSolicitudSubida = z.object({
  tipoContenido: z.enum(Object.keys(EXTENSIONES_POR_TIPO_IMAGEN), {
    error: 'El tipo de archivo debe ser image/jpeg, image/png o image/webp',
  }),
  tamano: z
    .number({ error: 'El tamaño es obligatorio' })
    .int('El tamaño debe ser un número entero de bytes')
    .min(1, 'El archivo no puede estar vacío')
    .max(TAMANO_MAXIMO_IMAGEN_BYTES, 'La imagen no puede superar los 5 MB'),
});

const carpetas = Object.values(CARPETAS_ALMACENAMIENTO).join('|');
const patronClave = new RegExp(`^(${carpetas})/[A-Za-z0-9._-]+$`);

const esquemaConsultaLectura = z.object({
  clave: z
    .string({ error: 'La clave del archivo es obligatoria' })
    .regex(patronClave, 'La clave del archivo no es válida')
    .refine((clave) => !clave.includes('..'), 'La clave del archivo no es válida'),
});

module.exports = { esquemaSolicitudSubida, esquemaConsultaLectura };
