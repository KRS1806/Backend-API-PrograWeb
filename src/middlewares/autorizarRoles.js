const { errorNoAutenticado, errorProhibido } = require('../utils/errorApi');

const autorizarRoles =
  (...rolesPermitidos) =>
  (req, res, next) => {
    if (!req.usuario) return next(errorNoAutenticado());
    if (!rolesPermitidos.includes(req.usuario.rol)) return next(errorProhibido());
    return next();
  };

module.exports = autorizarRoles;
