const responderExito = (res, datos, estado = 200) =>
  res.status(estado).json({ exito: true, datos });

const responderPaginado = (res, elementos, paginacion, adicionales = {}) =>
  res.status(200).json({ exito: true, datos: elementos, paginacion, ...adicionales });

module.exports = { responderExito, responderPaginado };
