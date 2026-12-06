const presentarReservacion = (reservacion) => ({
  id: reservacion._id,
  estado: reservacion.estado,
  evento: {
    id: reservacion.evento._id,
    nombre: reservacion.evento.nombre,
    fecha: reservacion.evento.fecha,
    ubicacion: reservacion.evento.ubicacion,
    estado: reservacion.evento.estado,
  },
  creadaEn: reservacion.createdAt,
  canceladaEn: reservacion.fechaCancelacion,
});

const presentarReservacionDeEvento = (reservacion) => ({
  id: reservacion._id,
  estado: reservacion.estado,
  asistente: { id: reservacion.usuario._id, nombre: reservacion.usuario.nombre, email: reservacion.usuario.email },
  creadaEn: reservacion.createdAt,
  canceladaEn: reservacion.fechaCancelacion,
});

const presentarReservacionParaAdministrador = (reservacion) => ({
  ...presentarReservacion(reservacion),
  asistente: { id: reservacion.usuario._id, nombre: reservacion.usuario.nombre, email: reservacion.usuario.email },
});

module.exports = { presentarReservacion, presentarReservacionDeEvento, presentarReservacionParaAdministrador };
