const presentarUsuario = (usuario) => ({
  id: usuario._id,
  nombre: usuario.nombre,
  email: usuario.email,
  rol: usuario.rol,
  estado: usuario.estado,
  correoVerificado: usuario.correoVerificado,
  creadoEn: usuario.createdAt,
});

module.exports = { presentarUsuario };
