const almacenamientoService = require('../services/almacenamiento.service');
const { responderExito } = require('../utils/respuesta');

const solicitarUrlSubida = async (req, res) => {
  const resultado = await almacenamientoService.generarUrlSubida(req.datosValidados.body);
  responderExito(res, resultado);
};

const solicitarUrlLectura = async (req, res) => {
  const resultado = await almacenamientoService.generarUrlLectura(req.datosValidados.query.clave, req.usuario);
  responderExito(res, resultado);
};

module.exports = { solicitarUrlSubida, solicitarUrlLectura };
