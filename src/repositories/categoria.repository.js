const Categoria = require('../models/categoria.model');

const crear = (datos) => Categoria.create(datos);

const listar = () => Categoria.find().sort({ nombre: 1 }).collation({ locale: 'es' });

const buscarPorId = (id) => Categoria.findById(id);

const actualizarPorId = (id, cambios) => Categoria.findByIdAndUpdate(id, cambios, { new: true, runValidators: true });

const eliminarPorId = (id) => Categoria.findByIdAndDelete(id);

const contar = () => Categoria.countDocuments();

module.exports = {
  contar, crear, listar, buscarPorId, actualizarPorId, eliminarPorId };
