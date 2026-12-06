const { Router } = require('express');
const almacenamientoController = require('../controllers/almacenamiento.controller');
const autenticar = require('../middlewares/autenticar');
const autorizarRoles = require('../middlewares/autorizarRoles');
const validar = require('../middlewares/validar');
const { ROLES } = require('../utils/constantes');
const { esquemaSolicitudSubida, esquemaConsultaLectura } = require('../validators/almacenamiento.validator');

const rutasAlmacenamiento = Router();

rutasAlmacenamiento.post(
  '/presign',
  autenticar,
  autorizarRoles(ROLES.ORGANIZADOR, ROLES.ADMINISTRADOR),
  validar({ body: esquemaSolicitudSubida }),
  almacenamientoController.solicitarUrlSubida
);
rutasAlmacenamiento.get(
  '/url',
  autenticar,
  validar({ query: esquemaConsultaLectura }),
  almacenamientoController.solicitarUrlLectura
);

module.exports = rutasAlmacenamiento;
