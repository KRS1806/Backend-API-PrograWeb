const { Router } = require('express');
const dashboardController = require('../controllers/dashboard.controller');
const autenticar = require('../middlewares/autenticar');
const autorizarRoles = require('../middlewares/autorizarRoles');
const { ROLES } = require('../utils/constantes');

const rutasDashboard = Router();

rutasDashboard.use(autenticar);

rutasDashboard.get('/organizer', autorizarRoles(ROLES.ORGANIZADOR, ROLES.ADMINISTRADOR), dashboardController.obtenerDeOrganizador);

rutasDashboard.get('/admin', autorizarRoles(ROLES.ADMINISTRADOR), dashboardController.obtenerDeAdministrador);

module.exports = rutasDashboard;
