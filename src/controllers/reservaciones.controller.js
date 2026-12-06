const reservacionesService = require('../services/reservaciones.service');
const { responderExito, responderPaginado } = require('../utils/respuesta');
const { armarPaginacion } = require('../utils/paginacion');
const {
  presentarReservacion,
  presentarReservacionDeEvento,
  presentarReservacionParaAdministrador,
} = require('../utils/presentarReservacion');

const crear = async (req, res) => {
  const { reservacion, entrada } = await reservacionesService.reservar({
    usuario: req.usuario,
    eventoId: req.datosValidados.body.evento,
  });
  const entradaCreada = { id: entrada._id, codigo: entrada.codigo };
  responderExito(res, { reservacion: presentarReservacion(reservacion), entrada: entradaCreada }, 201);
};

const listar = async (req, res) => {
  const consulta = req.datosValidados.query;
  const { reservaciones, total } = await reservacionesService.listarReservacionesDeUsuario({
    usuario: req.usuario,
    ...consulta,
  });
  responderPaginado(
    res,
    reservaciones.map(presentarReservacion),
    armarPaginacion({ pagina: consulta.pagina, limite: consulta.limite, total })
  );
};

const listarDeEvento = async (req, res) => {
  const { params, query } = req.datosValidados;
  const { reservaciones, total } = await reservacionesService.listarReservacionesDeEvento({
    usuario: req.usuario,
    eventoId: params.id,
    ...query,
  });
  responderPaginado(
    res,
    reservaciones.map(presentarReservacionDeEvento),
    armarPaginacion({ pagina: query.pagina, limite: query.limite, total })
  );
};

const listarTodas = async (req, res) => {
  const consulta = req.datosValidados.query;
  const { reservaciones, total } = await reservacionesService.listarTodasLasReservaciones(consulta);
  responderPaginado(
    res,
    reservaciones.map(presentarReservacionParaAdministrador),
    armarPaginacion({ pagina: consulta.pagina, limite: consulta.limite, total })
  );
};

const obtener = async (req, res) => {
  const reservacion = await reservacionesService.obtenerReservacionPropia({
    usuario: req.usuario,
    id: req.datosValidados.params.id,
  });
  responderExito(res, { reservacion: presentarReservacion(reservacion) });
};

const cancelar = async (req, res) => {
  const reservacion = await reservacionesService.cancelarReservacion({
    usuario: req.usuario,
    id: req.datosValidados.params.id,
  });
  responderExito(res, { reservacion: presentarReservacion(reservacion) });
};

module.exports = { crear, listar, listarDeEvento, listarTodas, obtener, cancelar };
