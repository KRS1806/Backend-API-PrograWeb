const { Router } = require('express');
const entradasController = require('../controllers/entradas.controller');
const autenticar = require('../middlewares/autenticar');
const autorizarRoles = require('../middlewares/autorizarRoles');
const validar = require('../middlewares/validar');
const { ROLES } = require('../utils/constantes');
const { esquemaParametroId } = require('../validators/comunes.validator');
const { esquemaListarEntradas, esquemaValidarEntrada } = require('../validators/entradas.validator');

const rutasEntradas = Router();

rutasEntradas.use(autenticar);

rutasEntradas.get('/', validar({ query: esquemaListarEntradas }), entradasController.listar);
rutasEntradas.post(
  '/validate',
  autorizarRoles(ROLES.ORGANIZADOR, ROLES.ADMINISTRADOR),
  validar({ body: esquemaValidarEntrada }),
  entradasController.validar
);
rutasEntradas.get('/:id', validar({ params: esquemaParametroId }), entradasController.obtener);

module.exports = rutasEntradas;
