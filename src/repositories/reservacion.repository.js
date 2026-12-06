const Reservacion = require('../models/reservacion.model');
const Evento = require('../models/evento.model');

const ZONA_HORARIA = 'America/Costa_Rica';
const { ESTADOS_RESERVACION } = require('../utils/constantes');

const CAMPOS_EVENTO_PUBLICOS = 'nombre fecha ubicacion estado';

const conEvento = (consulta) => consulta.populate('evento', CAMPOS_EVENTO_PUBLICOS);

const crear = (datos) => Reservacion.create(datos);

const buscarPorId = (id) => Reservacion.findById(id);

const eliminarPorId = (id) => Reservacion.deleteOne({ _id: id });

const buscarPorIdConEvento = (id) => conEvento(Reservacion.findById(id));

// Devuelve null si otra petición ya la canceló: así el espacio se devuelve una sola vez
const cancelarSiEstaConfirmada = (id) =>
  conEvento(
    Reservacion.findOneAndUpdate(
      { _id: id, estado: ESTADOS_RESERVACION.CONFIRMADA },
      { estado: ESTADOS_RESERVACION.CANCELADA, fechaCancelacion: new Date() },
      { new: true }
    )
  );

const listarDeUsuario = ({ filtro, saltar, limite }) =>
  conEvento(Reservacion.find(filtro).sort({ createdAt: -1, _id: -1 }).skip(saltar).limit(limite));

const existeConfirmada = async ({ eventoId, usuarioId }) =>
  Boolean(await Reservacion.exists({ evento: eventoId, usuario: usuarioId, estado: ESTADOS_RESERVACION.CONFIRMADA }));

const contar = (filtro) => Reservacion.countDocuments(filtro);

const listarConfirmadasDeEvento = (eventoId) =>
  Reservacion.find({ evento: eventoId, estado: ESTADOS_RESERVACION.CONFIRMADA }).populate('usuario', 'nombre email');

const cancelarConfirmadasDeEvento = (eventoId) =>
  Reservacion.updateMany(
    { evento: eventoId, estado: ESTADOS_RESERVACION.CONFIRMADA },
    { estado: ESTADOS_RESERVACION.CANCELADA, fechaCancelacion: new Date() }
  );

const listarDeEvento = ({ filtro, saltar, limite }) =>
  Reservacion.find(filtro).sort({ createdAt: -1, _id: -1 }).skip(saltar).limit(limite).populate('usuario', 'nombre email');

const filtrarPorEventos = (eventosIds) => (eventosIds ? { evento: { $in: eventosIds } } : {});

// Sin eventosIds cuenta las reservaciones de todos los eventos
const contarPorEstado = ({ eventosIds } = {}) =>
  Reservacion.aggregate([{ $match: filtrarPorEventos(eventosIds) }, { $group: { _id: '$estado', total: { $sum: 1 } } }]);

const contarPorDia = ({ eventosIds, desde }) =>
  Reservacion.aggregate([
    { $match: { ...filtrarPorEventos(eventosIds), createdAt: { $gte: desde } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: ZONA_HORARIA } },
        total: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

const listarTodas = ({ filtro, saltar, limite }) =>
  conEvento(Reservacion.find(filtro).sort({ createdAt: -1, _id: -1 }).skip(saltar).limit(limite)).populate('usuario', 'nombre email');

const CANTIDAD_EVENTOS_MAS_RESERVADOS = 5;

const calcularEventosMasReservados = () =>
  Reservacion.aggregate([
    { $match: { estado: ESTADOS_RESERVACION.CONFIRMADA } },
    { $group: { _id: '$evento', reservaciones: { $sum: 1 } } },
    { $sort: { reservaciones: -1, _id: 1 } },
    { $limit: CANTIDAD_EVENTOS_MAS_RESERVADOS },
    { $lookup: { from: Evento.collection.name, localField: '_id', foreignField: '_id', as: 'evento' } },
    { $unwind: '$evento' },
    { $project: { _id: 0, id: '$_id', nombre: '$evento.nombre', fecha: '$evento.fecha', reservaciones: 1 } },
  ]);

module.exports = {
  listarDeEvento,
  contarPorEstado,
  contarPorDia,
  listarTodas,
  calcularEventosMasReservados,
  crear,
  buscarPorId,
  eliminarPorId,
  buscarPorIdConEvento,
  cancelarSiEstaConfirmada,
  listarDeUsuario,
  existeConfirmada,
  contar,
  listarConfirmadasDeEvento,
  cancelarConfirmadasDeEvento,
};
