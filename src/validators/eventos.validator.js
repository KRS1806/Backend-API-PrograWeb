const { z } = require('zod');
const { ESTADOS_EVENTO, CARPETAS_ALMACENAMIENTO, EXTENSIONES_POR_TIPO_IMAGEN } = require('../utils/constantes');
const { esquemaPaginacion } = require('../utils/paginacion');
const { idMongo } = require('./comunes.validator');

const nombre = z
  .string({ error: 'El nombre es obligatorio' })
  .trim()
  .min(3, 'El nombre debe tener al menos 3 caracteres')
  .max(150, 'El nombre no puede superar los 150 caracteres');

const descripcion = z
  .string({ error: 'La descripción es obligatoria' })
  .trim()
  .min(10, 'La descripción debe tener al menos 10 caracteres')
  .max(3000, 'La descripción no puede superar los 3000 caracteres');

const ubicacion = z.object(
  {
    direccion: z.string({ error: 'La dirección es obligatoria' }).trim().min(3, 'La dirección es obligatoria'),
    ciudad: z.string({ error: 'La ciudad es obligatoria' }).trim().min(2, 'La ciudad es obligatoria'),
  },
  { error: 'La ubicación es obligatoria' }
);

const fecha = z.coerce
  .date({ error: 'La fecha y hora no son válidas' })
  .refine((valor) => valor > new Date(), 'La fecha del evento debe ser futura');

const capacidadMaxima = z
  .number({ error: 'La capacidad máxima debe ser un número' })
  .int('La capacidad máxima debe ser un número entero')
  .min(1, 'La capacidad máxima debe ser al menos 1')
  .max(100000, 'La capacidad máxima no puede superar 100000');

const precio = z
  .number({ error: 'El precio debe ser un número' })
  .min(0, 'El precio no puede ser negativo')
  .max(10000000, 'El precio es demasiado alto');

// Solo se aceptan claves con el formato que genera POST /uploads/presign (eventos/<uuid>.<extensión>),
// así un evento no puede apuntar a otra carpeta del bucket (por ejemplo, reportes/)
const extensionesImagen = Object.values(EXTENSIONES_POR_TIPO_IMAGEN).join('|');
const patronImagenClave = new RegExp(
  `^${CARPETAS_ALMACENAMIENTO.IMAGENES_EVENTOS}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(${extensionesImagen})$`
);
const imagenClave = z
  .string({ error: 'La imagen debe ser una clave de archivo' })
  .regex(patronImagenClave, 'La imagen no es válida; súbela primero con /api/uploads/presign');

const esquemaCrearEvento = z.object({
  nombre,
  descripcion,
  categoria: idMongo,
  ubicacion,
  fecha,
  capacidadMaxima,
  precio: precio.default(0),
  imagenClave: imagenClave.optional(),
});

const esquemaEditarEvento = z
  .object({
    nombre: nombre.optional(),
    descripcion: descripcion.optional(),
    categoria: idMongo.optional(),
    ubicacion: ubicacion.optional(),
    fecha: fecha.optional(),
    capacidadMaxima: capacidadMaxima.optional(),
    precio: precio.optional(),
    // null quita la imagen del evento
    imagenClave: imagenClave.nullable().optional(),
  })
  .refine((datos) => Object.keys(datos).length > 0, 'Debes enviar al menos un campo para editar');

const ORDENAMIENTOS = {
  date: { fecha: 1, _id: 1 },
  '-date': { fecha: -1, _id: -1 },
  price: { precio: 1, _id: 1 },
  '-price': { precio: -1, _id: -1 },
  name: { nombre: 1, _id: 1 },
  '-name': { nombre: -1, _id: -1 },
};

const crearOrden = (porDefecto) =>
  z.enum(Object.keys(ORDENAMIENTOS), { error: 'El ordenamiento no es válido' }).default(porDefecto);

const fechaDeConsulta = (mensaje) => z.coerce.date({ error: mensaje }).optional();

const camposDeBusqueda = (ordenPorDefecto) => ({
  category: idMongo.optional(),
  city: z.string().trim().min(1).max(100).optional(),
  from: fechaDeConsulta('La fecha inicial no es válida'),
  to: fechaDeConsulta('La fecha final no es válida'),
  search: z.string().trim().min(1).max(100).optional(),
  sort: crearOrden(ordenPorDefecto),
  ...esquemaPaginacion,
});

const rangoDeFechasValido = ({ from, to }) => !from || !to || from <= to;
const MENSAJE_RANGO = 'La fecha inicial no puede ser posterior a la final';

const traducirConsulta = ({ category, city, from, to, search, sort, page, limit, status, organizer }) => ({
  categoria: category,
  ciudad: city,
  desde: from,
  hasta: to,
  busqueda: search,
  estado: status,
  organizador: organizer,
  orden: ORDENAMIENTOS[sort],
  pagina: page,
  limite: limit,
});

const esquemaListarEventos = z
  .object(camposDeBusqueda('date'))
  .refine(rangoDeFechasValido, MENSAJE_RANGO)
  .transform(traducirConsulta);

const esquemaListarEventosAdmin = z
  .object({
    ...camposDeBusqueda('-date'),
    status: z.enum(Object.values(ESTADOS_EVENTO), { error: 'El estado no es válido' }).optional(),
    organizer: idMongo.optional(),
  })
  .refine(rangoDeFechasValido, MENSAJE_RANGO)
  .transform(traducirConsulta);

const esquemaListarMisEventos = z
  .object({
    status: z.enum(Object.values(ESTADOS_EVENTO), { error: 'El estado no es válido' }).optional(),
    sort: crearOrden('-date'),
    ...esquemaPaginacion,
  })
  .transform(({ status, sort, page, limit }) => ({
    estado: status,
    orden: ORDENAMIENTOS[sort],
    pagina: page,
    limite: limit,
  }));

module.exports = {
  esquemaCrearEvento,
  esquemaEditarEvento,
  esquemaListarEventos,
  esquemaListarEventosAdmin,
  esquemaListarMisEventos,
};
