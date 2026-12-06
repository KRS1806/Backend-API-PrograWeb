const presentarComentario = (comentario) => ({
  id: comentario._id,
  calificacion: comentario.calificacion,
  texto: comentario.texto,
  autor: { id: comentario.usuario._id, nombre: comentario.usuario.nombre },
  creadoEn: comentario.createdAt,
  actualizadoEn: comentario.updatedAt,
});

const presentarComentarioParaModeracion = (comentario) => ({
  ...presentarComentario(comentario),
  evento: { id: comentario.evento._id, nombre: comentario.evento.nombre },
});

module.exports = { presentarComentario, presentarComentarioParaModeracion };
