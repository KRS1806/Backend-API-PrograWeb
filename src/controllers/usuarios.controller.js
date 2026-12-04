const usuariosService = require('../services/usuarios.service');
const { responderExito, responderPaginado } = require('../utils/respuesta');
const { armarPaginacion } = require('../utils/paginacion');
const { presentarUsuario } = require('../utils/presentarUsuario');

const listar = async (req, res) => {
  const consulta = req.datosValidados.query;
  const { usuarios, total } = await usuariosService.listarUsuarios(consulta);
  responderPaginado(
    res,
    usuarios.map(presentarUsuario),
    armarPaginacion({ pagina: consulta.pagina, limite: consulta.limite, total })
  );
};

const obtener = async (req, res) => {
  const usuario = await usuariosService.obtenerUsuario(req.datosValidados.params.id);
  responderExito(res, { usuario: presentarUsuario(usuario) });
};

const cambiarRol = async (req, res) => {
  const usuario = await usuariosService.cambiarRol({
    administrador: req.usuario,
    id: req.datosValidados.params.id,
    rol: req.datosValidados.body.rol,
  });
  responderExito(res, { usuario: presentarUsuario(usuario) });
};

const cambiarEstado = async (req, res) => {
  const usuario = await usuariosService.cambiarEstado({
    administrador: req.usuario,
    id: req.datosValidados.params.id,
    estado: req.datosValidados.body.estado,
  });
  responderExito(res, { usuario: presentarUsuario(usuario) });
};

module.exports = { listar, obtener, cambiarRol, cambiarEstado };
