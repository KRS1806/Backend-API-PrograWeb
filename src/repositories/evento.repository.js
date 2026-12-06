const mongoose = require('mongoose');
const Evento = require('../models/evento.model');
const { ESTADOS_EVENTO } = require('../utils/constantes');

const poblar = (consulta) => consulta.populate('categoria', 'nombre').populate('organizador', 'nombre');

const existeConCategoria = async (categoriaId) => Boolean(await Evento.exists({ categoria: categoriaId }));

const crear = (datos) => Evento.create(datos);

const buscarPorId = (id) => Evento.findById(id);

const buscarPorIdConRelaciones = (id) => poblar(Evento.findById(id));

const listar = ({ filtro, orden, saltar, limite }) =>
  poblar(Evento.find(filtro).sort(orden).skip(saltar).limit(limite));

const contar = (filtro) => Evento.countDocuments(filtro);

const actualizarSiEstaEnEstado = ({ id, estados, cambios }) =>
  poblar(Evento.findOneAndUpdate({ _id: id, estado: { $in: estados } }, cambios, { new: true }));

// Los espacios disponibles se mueven con $inc para no pisar reservaciones simultáneas;
// el filtro por capacidad actual y por espacios libres evita dejarlos en negativo
const ajustarCapacidad = ({ id, estados, capacidadActual, capacidadNueva, cambios }) =>
  poblar(
    Evento.findOneAndUpdate(
      {
        _id: id,
        estado: { $in: estados },
        capacidadMaxima: capacidadActual,
        espaciosDisponibles: { $gte: capacidadActual - capacidadNueva },
      },
      {
        $set: { ...cambios, capacidadMaxima: capacidadNueva },
        $inc: { espaciosDisponibles: capacidadNueva - capacidadActual },
      },
      { new: true }
    )
  );

// Un solo paso atómico: comprueba que se pueda reservar y descuenta el espacio,
// así dos personas no pueden quedarse con el último espacio a la vez
const tomarEspacio = (id) =>
  Evento.findOneAndUpdate(
    {
      _id: id,
      estado: ESTADOS_EVENTO.PUBLICADO,
      fecha: { $gt: new Date() },
      espaciosDisponibles: { $gte: 1 },
    },
    { $inc: { espaciosDisponibles: -1 } },
    { new: true }
  );

// Nunca supera la capacidad, aunque se pidiera devolver un espacio de más
const devolverEspacio = (id) =>
  Evento.updateOne({ _id: id, $expr: { $lt: ['$espaciosDisponibles', '$capacidadMaxima'] } }, { $inc: { espaciosDisponibles: 1 } });

const CANTIDAD_EVENTOS_PROXIMOS = 5;

// Una sola consulta con varias agregaciones sobre los eventos del organizador
const calcularEstadisticasDeOrganizador = async (organizadorId) => {
  const eventosActivos = { estado: ESTADOS_EVENTO.PUBLICADO, fecha: { $gt: new Date() } };

  const [resultado] = await Evento.aggregate([
    { $match: { organizador: new mongoose.Types.ObjectId(organizadorId) } },
    {
      $facet: {
        porEstado: [{ $group: { _id: '$estado', total: { $sum: 1 } } }],
        activos: [
          { $match: eventosActivos },
          {
            $group: {
              _id: null,
              cantidad: { $sum: 1 },
              capacidadTotal: { $sum: '$capacidadMaxima' },
              espaciosDisponibles: { $sum: '$espaciosDisponibles' },
            },
          },
        ],
        proximos: [
          { $match: eventosActivos },
          { $sort: { fecha: 1, _id: 1 } },
          { $limit: CANTIDAD_EVENTOS_PROXIMOS },
          { $project: { nombre: 1, fecha: 1, capacidadMaxima: 1, espaciosDisponibles: 1 } },
        ],
        identificadores: [{ $project: { _id: 1 } }],
      },
    },
  ]);

  return {
    porEstado: resultado.porEstado,
    activos: resultado.activos[0] ?? { cantidad: 0, capacidadTotal: 0, espaciosDisponibles: 0 },
    proximos: resultado.proximos,
    identificadores: resultado.identificadores.map((evento) => evento._id),
  };
};

const calcularEstadisticasGenerales = async () => {
  const [resultado] = await Evento.aggregate([
    {
      $facet: {
        porEstado: [{ $group: { _id: '$estado', total: { $sum: 1 } } }],
        activos: [
          { $match: { estado: ESTADOS_EVENTO.PUBLICADO, fecha: { $gt: new Date() } } },
          {
            $group: {
              _id: null,
              cantidad: { $sum: 1 },
              capacidadTotal: { $sum: '$capacidadMaxima' },
              espaciosDisponibles: { $sum: '$espaciosDisponibles' },
            },
          },
        ],
      },
    },
  ]);
  return {
    porEstado: resultado.porEstado,
    activos: resultado.activos[0] ?? { cantidad: 0, capacidadTotal: 0, espaciosDisponibles: 0 },
  };
};

module.exports = {
  calcularEstadisticasGenerales,
  calcularEstadisticasDeOrganizador,
  tomarEspacio,
  devolverEspacio,
  existeConCategoria,
  crear,
  buscarPorId,
  buscarPorIdConRelaciones,
  listar,
  contar,
  actualizarSiEstaEnEstado,
  ajustarCapacidad,
};
