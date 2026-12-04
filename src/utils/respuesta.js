const responderExito = (res, datos, estado = 200) =>
  res.status(estado).json({ exito: true, datos });

const responderPaginado = (res, elementos, paginacion) =>
  res.status(200).json({ exito: true, datos: elementos, paginacion });

module.exports = { responderExito, responderPaginado };
