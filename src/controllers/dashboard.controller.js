const dashboardService = require('../services/dashboard.service');
const { responderExito } = require('../utils/respuesta');

const obtenerDeOrganizador = async (req, res) => {
  const dashboard = await dashboardService.obtenerDashboardDeOrganizador(req.usuario.id);
  responderExito(res, dashboard);
};

const obtenerDeAdministrador = async (req, res) => {
  responderExito(res, await dashboardService.obtenerDashboardDeAdministrador());
};

module.exports = { obtenerDeOrganizador, obtenerDeAdministrador };
