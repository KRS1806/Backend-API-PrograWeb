const entradasService = require('../services/entradas.service');
const { responderExito, responderPaginado } = require('../utils/respuesta');
const { armarPaginacion } = require('../utils/paginacion');
const { presentarEntrada } = require('../utils/presentarEntrada');

const listar = async (req, res) => {
  const consulta = req.datosValidados.query;
  const { entradas, total } = await entradasService.listarEntradasDeUsuario({ usuario: req.usuario, ...consulta });
  responderPaginado(
    res,
    entradas.map((entrada) => presentarEntrada(entrada)),
    armarPaginacion({ pagina: consulta.pagina, limite: consulta.limite, total })
  );
};

const obtener = async (req, res) => {
  const { entrada, qr } = await entradasService.obtenerEntradaPropia({
    usuario: req.usuario,
    id: req.datosValidados.params.id,
  });
  responderExito(res, { entrada: presentarEntrada(entrada, { qr }) });
};

const validar = async (req, res) => {
  const entrada = await entradasService.validarEntrada({
    usuario: req.usuario,
    contenidoQr: req.datosValidados.body.codigo,
  });
  responderExito(res, { entrada: presentarEntrada(entrada) });
};

module.exports = { listar, obtener, validar };
