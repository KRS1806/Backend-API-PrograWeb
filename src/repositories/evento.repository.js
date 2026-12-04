const Evento = require('../models/evento.model');

const existeConCategoria = async (categoriaId) => Boolean(await Evento.exists({ categoria: categoriaId }));

module.exports = { existeConCategoria };
