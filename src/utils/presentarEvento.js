const { firmarImagenDeEvento } = require('../services/almacenamiento.service');

const presentarEvento = (evento) => ({
  id: evento._id,
  nombre: evento.nombre,
  descripcion: evento.descripcion,
  categoria: { id: evento.categoria._id, nombre: evento.categoria.nombre },
  ubicacion: { direccion: evento.ubicacion.direccion, ciudad: evento.ubicacion.ciudad },
  fecha: evento.fecha,
  capacidadMaxima: evento.capacidadMaxima,
  espaciosDisponibles: evento.espaciosDisponibles,
  precio: evento.precio,
  estado: evento.estado,
  imagenClave: evento.imagenClave ?? null,
  organizador: { id: evento.organizador._id, nombre: evento.organizador.nombre },
  creadoEn: evento.createdAt,
});

// El catálogo es público y GET /uploads/url exige sesión, así que la URL firmada de la imagen
// viaja con el evento: un invitado también ve las imágenes y no hace falta otra petición por tarjeta
const presentarEventoConImagen = async (evento) => ({
  ...presentarEvento(evento),
  imagenUrl: await firmarImagenDeEvento(evento.imagenClave),
});

module.exports = { presentarEvento, presentarEventoConImagen };
