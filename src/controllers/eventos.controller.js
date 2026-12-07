const eventosService = require('../services/eventos.service');
const { responderExito, responderPaginado } = require('../utils/respuesta');
const { armarPaginacion } = require('../utils/paginacion');
const { presentarEventoConImagen } = require('../utils/presentarEvento');

const responderListado = async (res, consulta, { eventos, total }) =>
  responderPaginado(
    res,
    await Promise.all(eventos.map(presentarEventoConImagen)),
    armarPaginacion({ pagina: consulta.pagina, limite: consulta.limite, total })
  );

const listar = async (req, res) => {
  const consulta = req.datosValidados.query;
  await responderListado(res, consulta, await eventosService.listarEventosPublicos(consulta));
};

const listarParaAdministrador = async (req, res) => {
  const consulta = req.datosValidados.query;
  await responderListado(res, consulta, await eventosService.listarEventosParaAdministrador(consulta));
};

const listarPropios = async (req, res) => {
  const consulta = req.datosValidados.query;
  await responderListado(res, consulta, await eventosService.listarEventosDelOrganizador({ usuario: req.usuario, ...consulta }));
};

const obtener = async (req, res) => {
  const evento = await eventosService.obtenerEvento({ id: req.datosValidados.params.id, usuario: req.usuario });
  responderExito(res, { evento: await presentarEventoConImagen(evento) });
};

const crear = async (req, res) => {
  const evento = await eventosService.crearEvento({ usuario: req.usuario, datos: req.datosValidados.body });
  responderExito(res, { evento: await presentarEventoConImagen(evento) }, 201);
};

const editar = async (req, res) => {
  const { params, body } = req.datosValidados;
  const evento = await eventosService.editarEvento({ usuario: req.usuario, id: params.id, cambios: body });
  responderExito(res, { evento: await presentarEventoConImagen(evento) });
};

const publicar = async (req, res) => {
  const evento = await eventosService.publicarEvento({ usuario: req.usuario, id: req.datosValidados.params.id });
  responderExito(res, { evento: await presentarEventoConImagen(evento) });
};

const cancelar = async (req, res) => {
  const evento = await eventosService.cancelarEvento({ usuario: req.usuario, id: req.datosValidados.params.id });
  responderExito(res, { evento: await presentarEventoConImagen(evento) });
};

module.exports = { listar, listarParaAdministrador, listarPropios, obtener, crear, editar, publicar, cancelar };
