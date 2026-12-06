const Entrada = require('../models/entrada.model');
const { ESTADOS_ENTRADA } = require('../utils/constantes');

const CAMPOS_EVENTO = 'nombre fecha ubicacion estado organizador';

const crear = (datos) => Entrada.create(datos);

const buscarPorIdConRelaciones = (id) =>
  Entrada.findById(id).populate('evento', CAMPOS_EVENTO).populate('usuario', 'nombre email');

const buscarPorCodigoConRelaciones = (codigo) =>
  Entrada.findOne({ codigo }).populate('evento', CAMPOS_EVENTO).populate('usuario', 'nombre email');

const listarDeUsuario = ({ filtro, saltar, limite }) =>
  Entrada.find(filtro)
    .sort({ createdAt: -1, _id: -1 })
    .skip(saltar)
    .limit(limite)
    .populate('evento', CAMPOS_EVENTO)
    .populate('usuario', 'nombre email');

const contar = (filtro) => Entrada.countDocuments(filtro);

const buscarPorReservacion = (reservacionId) => Entrada.findOne({ reservacion: reservacionId });

// Devuelve null si ya fue usada o anulada: así una entrada no se puede usar dos veces
const marcarComoUsadaSiEsValida = (codigo) =>
  Entrada.findOneAndUpdate(
    { codigo, estado: ESTADOS_ENTRADA.VALIDA },
    { estado: ESTADOS_ENTRADA.USADA, fechaUso: new Date() },
    { new: true }
  );

const anularVigentes = (filtro) =>
  Entrada.updateMany({ ...filtro, estado: ESTADOS_ENTRADA.VALIDA }, { estado: ESTADOS_ENTRADA.ANULADA });

const anularDeReservacion = (reservacionId) => anularVigentes({ reservacion: reservacionId });

const anularDeEvento = (eventoId) => anularVigentes({ evento: eventoId });

const contarPorEstado = () => Entrada.aggregate([{ $group: { _id: '$estado', total: { $sum: 1 } } }]);

module.exports = {
  contarPorEstado,
  crear,
  buscarPorIdConRelaciones,
  buscarPorCodigoConRelaciones,
  buscarPorReservacion,
  listarDeUsuario,
  contar,
  marcarComoUsadaSiEsValida,
  anularDeReservacion,
  anularDeEvento,
};
