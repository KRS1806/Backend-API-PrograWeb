const { Router } = require('express');
const comentariosController = require('../controllers/comentarios.controller');
const autenticar = require('../middlewares/autenticar');
const validar = require('../middlewares/validar');
const { esquemaParametroId } = require('../validators/comunes.validator');
const {
  esquemaCrearComentario,
  esquemaEditarComentario,
  esquemaListarComentarios,
} = require('../validators/comentarios.validator');

// Se monta en /events/:id/comments
const rutasComentariosDeEvento = Router({ mergeParams: true });

rutasComentariosDeEvento.get(
  '/',
  validar({ params: esquemaParametroId, query: esquemaListarComentarios }),
  comentariosController.listarDeEvento
);
rutasComentariosDeEvento.post(
  '/',
  autenticar,
  validar({ params: esquemaParametroId, body: esquemaCrearComentario }),
  comentariosController.crear
);

// Se monta en /comments
const rutasComentarios = Router();

rutasComentarios.use(autenticar);
rutasComentarios.patch(
  '/:id',
  validar({ params: esquemaParametroId, body: esquemaEditarComentario }),
  comentariosController.editar
);
rutasComentarios.delete('/:id', validar({ params: esquemaParametroId }), comentariosController.eliminar);

module.exports = { rutasComentariosDeEvento, rutasComentarios };
