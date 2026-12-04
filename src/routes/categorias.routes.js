const { Router } = require('express');
const categoriasController = require('../controllers/categorias.controller');
const autenticar = require('../middlewares/autenticar');
const autorizarRoles = require('../middlewares/autorizarRoles');
const validar = require('../middlewares/validar');
const { ROLES } = require('../utils/constantes');
const { esquemaParametroId } = require('../validators/comunes.validator');
const { esquemaCrearCategoria, esquemaEditarCategoria } = require('../validators/categorias.validator');

const rutasCategorias = Router();

const soloAdministrador = [autenticar, autorizarRoles(ROLES.ADMINISTRADOR)];

rutasCategorias.get('/', categoriasController.listar);
rutasCategorias.post('/', soloAdministrador, validar({ body: esquemaCrearCategoria }), categoriasController.crear);
rutasCategorias.patch(
  '/:id',
  soloAdministrador,
  validar({ params: esquemaParametroId, body: esquemaEditarCategoria }),
  categoriasController.editar
);
rutasCategorias.delete(
  '/:id',
  soloAdministrador,
  validar({ params: esquemaParametroId }),
  categoriasController.eliminar
);

module.exports = rutasCategorias;
