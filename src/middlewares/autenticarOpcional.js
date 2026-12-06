const autenticar = require('./autenticar');

// Para rutas públicas que muestran más información a quien tiene sesión.
// Sin encabezado de autorización sigue como visitante; con uno inválido responde 401.
const autenticarOpcional = (req, res, next) => (req.headers.authorization ? autenticar(req, res, next) : next());

module.exports = autenticarOpcional;
