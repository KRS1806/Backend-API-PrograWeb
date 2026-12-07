const reportesService = require('../services/reportes.service');
const { responderExito } = require('../utils/respuesta');

const generarReporte = async (req, res) => {
  const resultado = await reportesService.generarReporte({ usuario: req.usuario, ...req.datosValidados.body });
  responderExito(res, resultado);
};

module.exports = { generarReporte };
