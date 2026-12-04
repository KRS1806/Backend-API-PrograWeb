const mongoose = require('mongoose');
const { responderExito } = require('../utils/respuesta');

const ESTADO_CONEXION_ACTIVA = 1;

const consultarSalud = (req, res) => {
  const baseDatosConectada = mongoose.connection.readyState === ESTADO_CONEXION_ACTIVA;
  responderExito(res, {
    estado: 'activo',
    baseDatos: baseDatosConectada ? 'conectada' : 'desconectada',
  });
};

module.exports = { consultarSalud };
