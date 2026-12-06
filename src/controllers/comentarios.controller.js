const comentariosService = require('../services/comentarios.service');
const { responderExito, responderPaginado } = require('../utils/respuesta');
const { armarPaginacion } = require('../utils/paginacion');
const { presentarComentario, presentarComentarioParaModeracion } = require('../utils/presentarComentario');

const listarDeEvento = async (req, res) => {
  const { params, query } = req.datosValidados;
  const { comentarios, total, resumen } = await comentariosService.listarComentariosDeEvento({
    eventoId: params.id,
    ...query,
  });
  responderPaginado(
    res,
    comentarios.map(presentarComentario),
    armarPaginacion({ pagina: query.pagina, limite: query.limite, total }),
    { resumen }
  );
};

const listarParaModeracion = async (req, res) => {
  const consulta = req.datosValidados.query;
  const { comentarios, total } = await comentariosService.listarComentariosParaModeracion(consulta);
  responderPaginado(
    res,
    comentarios.map(presentarComentarioParaModeracion),
    armarPaginacion({ pagina: consulta.pagina, limite: consulta.limite, total })
  );
};

const crear = async (req, res) => {
  const { params, body } = req.datosValidados;
  const comentario = await comentariosService.crearComentario({ usuario: req.usuario, eventoId: params.id, datos: body });
  responderExito(res, { comentario: presentarComentario(comentario) }, 201);
};

const editar = async (req, res) => {
  const { params, body } = req.datosValidados;
  const comentario = await comentariosService.editarComentario({ usuario: req.usuario, id: params.id, cambios: body });
  responderExito(res, { comentario: presentarComentario(comentario) });
};

const eliminar = async (req, res) => {
  await comentariosService.eliminarComentario({ usuario: req.usuario, id: req.datosValidados.params.id });
  responderExito(res, { mensaje: 'Comentario eliminado' });
};

module.exports = { listarDeEvento, listarParaModeracion, crear, editar, eliminar };
