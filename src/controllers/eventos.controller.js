const eventosService = require('../services/eventos.service');
const { responderExito, responderPaginado } = require('../utils/respuesta');
const { armarPaginacion } = require('../utils/paginacion');
const { presentarEvento } = require('../utils/presentarEvento');

const responderListado = (res, consulta, { eventos, total }) =>
  responderPaginado(
    res,
    eventos.map(presentarEvento),
    armarPaginacion({ pagina: consulta.pagina, limite: consulta.limite, total })
  );

const listar = async (req, res) => {
  const consulta = req.datosValidados.query;
  responderListado(res, consulta, await eventosService.listarEventosPublicos(consulta));
};

const listarParaAdministrador = async (req, res) => {
  const consulta = req.datosValidados.query;
  responderListado(res, consulta, await eventosService.listarEventosParaAdministrador(consulta));
};

const listarPropios = async (req, res) => {
  const consulta = req.datosValidados.query;
  responderListado(res, consulta, await eventosService.listarEventosDelOrganizador({ usuario: req.usuario, ...consulta }));
};

const obtener = async (req, res) => {
  const evento = await eventosService.obtenerEvento({ id: req.datosValidados.params.id, usuario: req.usuario });
  responderExito(res, { evento: presentarEvento(evento) });
};

const crear = async (req, res) => {
  const evento = await eventosService.crearEvento({ usuario: req.usuario, datos: req.datosValidados.body });
  responderExito(res, { evento: presentarEvento(evento) }, 201);
};

const editar = async (req, res) => {
  const { params, body } = req.datosValidados;
  const evento = await eventosService.editarEvento({ usuario: req.usuario, id: params.id, cambios: body });
  responderExito(res, { evento: presentarEvento(evento) });
};

const publicar = async (req, res) => {
  const evento = await eventosService.publicarEvento({ usuario: req.usuario, id: req.datosValidados.params.id });
  responderExito(res, { evento: presentarEvento(evento) });
};

const cancelar = async (req, res) => {
  const evento = await eventosService.cancelarEvento({ usuario: req.usuario, id: req.datosValidados.params.id });
  responderExito(res, { evento: presentarEvento(evento) });
};

module.exports = { listar, listarParaAdministrador, listarPropios, obtener, crear, editar, publicar, cancelar };
