const { Router } = require('express');
const usuariosController = require('../controllers/usuarios.controller');
const autenticar = require('../middlewares/autenticar');
const autorizarRoles = require('../middlewares/autorizarRoles');
const validar = require('../middlewares/validar');
const { ROLES } = require('../utils/constantes');
const { esquemaParametroId } = require('../validators/comunes.validator');
const { esquemaListarUsuarios, esquemaCambiarRol, esquemaCambiarEstado } = require('../validators/usuarios.validator');

const rutasUsuarios = Router();

rutasUsuarios.use(autenticar, autorizarRoles(ROLES.ADMINISTRADOR));

rutasUsuarios.get('/', validar({ query: esquemaListarUsuarios }), usuariosController.listar);
rutasUsuarios.get('/:id', validar({ params: esquemaParametroId }), usuariosController.obtener);
rutasUsuarios.patch(
  '/:id/role',
  validar({ params: esquemaParametroId, body: esquemaCambiarRol }),
  usuariosController.cambiarRol
);
rutasUsuarios.patch(
  '/:id/status',
  validar({ params: esquemaParametroId, body: esquemaCambiarEstado }),
  usuariosController.cambiarEstado
);

module.exports = rutasUsuarios;
