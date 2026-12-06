const mongoose = require('mongoose');
const Comentario = require('../models/comentario.model');

const conAutor = (consulta) => consulta.populate('usuario', 'nombre');

const crear = (datos) => Comentario.create(datos);

const buscarPorId = (id) => Comentario.findById(id);

const buscarPorIdConAutor = (id) => conAutor(Comentario.findById(id));

const listarDeEvento = ({ eventoId, saltar, limite }) =>
  conAutor(Comentario.find({ evento: eventoId }).sort({ createdAt: -1, _id: -1 }).skip(saltar).limit(limite));

const contarDeEvento = (eventoId) => Comentario.countDocuments({ evento: eventoId });

const calcularResumenDeEvento = async (eventoId) => {
  const [resumen] = await Comentario.aggregate([
    { $match: { evento: new mongoose.Types.ObjectId(eventoId) } },
    { $group: { _id: null, promedio: { $avg: '$calificacion' }, total: { $sum: 1 } } },
  ]);
  return resumen ?? { promedio: null, total: 0 };
};

const calcularResumenGeneral = async () => {
  const [resumen] = await Comentario.aggregate([
    { $group: { _id: null, promedio: { $avg: '$calificacion' }, total: { $sum: 1 } } },
  ]);
  return resumen ?? { promedio: null, total: 0 };
};

const listarTodos = ({ filtro, saltar, limite }) =>
  conAutor(Comentario.find(filtro).sort({ createdAt: -1, _id: -1 }).skip(saltar).limit(limite)).populate('evento', 'nombre');

const contar = (filtro) => Comentario.countDocuments(filtro);

const actualizarPorId = (id, cambios) =>
  conAutor(Comentario.findByIdAndUpdate(id, cambios, { new: true, runValidators: true }));

const eliminarPorId = (id) => Comentario.deleteOne({ _id: id });

module.exports = {
  crear,
  buscarPorId,
  buscarPorIdConAutor,
  listarDeEvento,
  contarDeEvento,
  calcularResumenDeEvento,
  calcularResumenGeneral,
  listarTodos,
  contar,
  actualizarPorId,
  eliminarPorId,
};
