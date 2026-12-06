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
  organizador: { id: evento.organizador._id, nombre: evento.organizador.nombre },
  creadoEn: evento.createdAt,
});

module.exports = { presentarEvento };
