const { Router } = require('express');
const reservacionesController = require('../controllers/reservaciones.controller');
const autenticar = require('../middlewares/autenticar');
const validar = require('../middlewares/validar');
const { esquemaParametroId } = require('../validators/comunes.validator');
const { esquemaCrearReservacion, esquemaListarReservaciones } = require('../validators/reservaciones.validator');

const rutasReservaciones = Router();

rutasReservaciones.use(autenticar);

rutasReservaciones.post('/', validar({ body: esquemaCrearReservacion }), reservacionesController.crear);
rutasReservaciones.get('/', validar({ query: esquemaListarReservaciones }), reservacionesController.listar);
rutasReservaciones.get('/:id', validar({ params: esquemaParametroId }), reservacionesController.obtener);
rutasReservaciones.post('/:id/cancel', validar({ params: esquemaParametroId }), reservacionesController.cancelar);

module.exports = rutasReservaciones;
