const { Router } = require('express');
const reportesController = require('../controllers/reportes.controller');
const autenticar = require('../middlewares/autenticar');
const autorizarRoles = require('../middlewares/autorizarRoles');
const validar = require('../middlewares/validar');
const { ROLES } = require('../utils/constantes');
const { esquemaSolicitudReporte } = require('../validators/reportes.validator');

const rutasReportes = Router();

rutasReportes.post(
  '/',
  autenticar,
  autorizarRoles(ROLES.ORGANIZADOR, ROLES.ADMINISTRADOR),
  validar({ body: esquemaSolicitudReporte }),
  reportesController.generarReporte
);

module.exports = rutasReportes;
