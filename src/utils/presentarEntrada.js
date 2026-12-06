const presentarEntrada = (entrada, { qr } = {}) => ({
  id: entrada._id,
  codigo: entrada.codigo,
  estado: entrada.estado,
  evento: {
    id: entrada.evento._id,
    nombre: entrada.evento.nombre,
    fecha: entrada.evento.fecha,
    ubicacion: entrada.evento.ubicacion,
    estado: entrada.evento.estado,
  },
  asistente: { nombre: entrada.usuario.nombre, email: entrada.usuario.email },
  reservadaEn: entrada.createdAt,
  usadaEn: entrada.fechaUso,
  qr,
});

module.exports = { presentarEntrada };
