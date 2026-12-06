const { Router } = require('express');
const eventosController = require('../controllers/eventos.controller');
const reservacionesController = require('../controllers/reservaciones.controller');
const comentariosController = require('../controllers/comentarios.controller');
const autenticar = require('../middlewares/autenticar');
const autorizarRoles = require('../middlewares/autorizarRoles');
const validar = require('../middlewares/validar');
const { ROLES } = require('../utils/constantes');
const { esquemaListarEventosAdmin } = require('../validators/eventos.validator');
const { esquemaListarTodasLasReservaciones } = require('../validators/reservaciones.validator');
const { esquemaListarParaModeracion } = require('../validators/comentarios.validator');

// Consultas globales del panel administrativo (RF-09)
const rutasAdmin = Router();

rutasAdmin.use(autenticar, autorizarRoles(ROLES.ADMINISTRADOR));

rutasAdmin.get('/events', validar({ query: esquemaListarEventosAdmin }), eventosController.listarParaAdministrador);
rutasAdmin.get('/reservations', validar({ query: esquemaListarTodasLasReservaciones }), reservacionesController.listarTodas);
rutasAdmin.get('/comments', validar({ query: esquemaListarParaModeracion }), comentariosController.listarParaModeracion);

module.exports = rutasAdmin;
