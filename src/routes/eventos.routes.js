const { Router } = require('express');
const eventosController = require('../controllers/eventos.controller');
const reservacionesController = require('../controllers/reservaciones.controller');
const autenticar = require('../middlewares/autenticar');
const autenticarOpcional = require('../middlewares/autenticarOpcional');
const autorizarRoles = require('../middlewares/autorizarRoles');
const validar = require('../middlewares/validar');
const { ROLES } = require('../utils/constantes');
const { esquemaParametroId } = require('../validators/comunes.validator');
const { esquemaListarReservaciones } = require('../validators/reservaciones.validator');
const {
  esquemaCrearEvento,
  esquemaEditarEvento,
  esquemaListarEventos,
  esquemaListarMisEventos,
} = require('../validators/eventos.validator');

const rutasEventos = Router();

const gestoresDeEventos = [autenticar, autorizarRoles(ROLES.ORGANIZADOR, ROLES.ADMINISTRADOR)];
const validarId = validar({ params: esquemaParametroId });

rutasEventos.get('/', validar({ query: esquemaListarEventos }), eventosController.listar);
rutasEventos.get('/mine', gestoresDeEventos, validar({ query: esquemaListarMisEventos }), eventosController.listarPropios);
rutasEventos.get('/:id', autenticarOpcional, validarId, eventosController.obtener);
rutasEventos.post('/', gestoresDeEventos, validar({ body: esquemaCrearEvento }), eventosController.crear);
rutasEventos.patch(
  '/:id',
  gestoresDeEventos,
  validar({ params: esquemaParametroId, body: esquemaEditarEvento }),
  eventosController.editar
);
rutasEventos.get(
  '/:id/reservations',
  gestoresDeEventos,
  validar({ params: esquemaParametroId, query: esquemaListarReservaciones }),
  reservacionesController.listarDeEvento
);
rutasEventos.post('/:id/publish', gestoresDeEventos, validarId, eventosController.publicar);
rutasEventos.post('/:id/cancel', gestoresDeEventos, validarId, eventosController.cancelar);

module.exports = rutasEventos;
