const { errorNoEncontrado } = require('../utils/errorApi');

const rutaNoEncontrada = (req, res, next) => {
  next(errorNoEncontrado(`La ruta ${req.method} ${req.originalUrl} no existe`));
};

module.exports = rutaNoEncontrada;
